#!/usr/bin/perl
# Local server for the stall, for Mac and Linux. Perl is part of both, python is not on a new Mac.
# It serves the game on 127.0.0.1 and keeps the visitor list on the Desktop. Nothing goes online.
# The browser builds the Excel file, this only reads and writes it. server.ps1 does the same on Windows.
use strict; use warnings;
use IO::Socket::INET; use IO::Handle; use Cwd qw(realpath); use Fcntl qw(:flock); use Digest::SHA qw(sha256_hex);
use File::Basename qw(dirname); use File::Copy qw(copy); use POSIX qw(strftime);

my $root = realpath(dirname(__FILE__).'/..');
my $open = !grep { $_ eq '--no-open' } @ARGV;
my $limit = 20*1024*1024;
my %types = (html=>'text/html; charset=utf-8', css=>'text/css; charset=utf-8', js=>'text/javascript; charset=utf-8',
  png=>'image/png', jpg=>'image/jpeg', jpeg=>'image/jpeg', gif=>'image/gif', svg=>'image/svg+xml', webp=>'image/webp',
  ico=>'image/x-icon', woff2=>'font/woff2', mp3=>'audio/mpeg', ogg=>'audio/ogg', wav=>'audio/wav');

# STALL_DESKTOP is for tests
my $desktop = $ENV{STALL_DESKTOP};
if (!$desktop) {
  $desktop = `xdg-user-dir DESKTOP 2>/dev/null` if $^O ne 'darwin'; $desktop //= ''; chomp $desktop;
  $desktop =~ s{/+$}{};
  $desktop = "$ENV{HOME}/Desktop" if !$desktop || $desktop eq $ENV{HOME};
}
mkdir $desktop unless -d $desktop;
my $backups = "$desktop/Space Runners backups";
# a Desktop that iCloud or another program copies is not only on this laptop
my $cloud = $desktop =~ /OneDrive|Dropbox|Google ?Drive/i || (!$ENV{STALL_DESKTOP} && -e "$ENV{HOME}/Library/Mobile Documents/com~apple~CloudDocs/Desktop") ? 1 : 0;

$SIG{PIPE} = 'IGNORE';
sub fetch_hello {
  my ($port) = @_;
  my $s = IO::Socket::INET->new(PeerAddr=>'127.0.0.1', PeerPort=>$port) or return '';
  print $s "GET /stall/hello HTTP/1.1\r\nHost: 127.0.0.1:$port\r\nX-Stall: 1\r\n\r\n";
  my $text = ''; eval { local $SIG{ALRM} = sub { die }; alarm 2; local $/; $text = <$s>; alarm 0 }; alarm 0;
  return $text // '';
}
sub browse {
  my ($url) = @_; return unless $open;
  if ($^O eq 'darwin') { system('open', $url) } else { system("xdg-open '$url' >/dev/null 2>&1 &") }
}
# always the same port if possible: the browser keeps scores and waiting entries per address
my ($server, $port); my $first = $ENV{STALL_PORT} || 8470;
for my $p ($first .. $first+4) {
  if (fetch_hello($p) =~ /"stall":1/) { print "Already running: http://127.0.0.1:$p/\n"; browse("http://127.0.0.1:$p/"); exit 0 }
  $server = IO::Socket::INET->new(LocalAddr=>'127.0.0.1', LocalPort=>$p, Listen=>64, ReuseAddr=>1, Proto=>'tcp');
  if ($server) { $port = $p; last }
}
die "Ports $first to ".($first+4)." are all in use.\n" unless $server;
open(my $rnd, '<:raw', '/dev/urandom') or die "no random numbers: $!"; read($rnd, my $raw, 24); close $rnd;
my $token = unpack('H*', $raw);
my $origin = "http://127.0.0.1:$port";
$| = 1;
print "\nSpace Runners is running: $origin/\nVisitor list page:        $origin/organiser.html\nExcel file:               $desktop/Space Runners visitors.xlsx\n";
print "NOTE: this Desktop is copied to a cloud, so the list is not only on this laptop.\n" if $cloud;
print "\nKeep this window open. Close it to stop the game.\n";
browse("$origin/");

$SIG{CHLD} = 'IGNORE';
while (1) {
  my $c = $server->accept or next;
  my $pid = fork;
  if (defined $pid && !$pid) { close $server; $SIG{ALRM} = sub { POSIX::_exit(0) }; alarm 30; eval { serve($c) }; close $c; POSIX::_exit(0) }
  close $c;
}

sub answer {
  my ($c, $code, $body, %h) = @_;
  my %words = (200=>'OK', 400=>'Bad Request', 403=>'Forbidden', 404=>'Not Found', 405=>'Method Not Allowed', 409=>'Conflict', 413=>'Too Large', 423=>'Locked', 500=>'Error');
  %h = ('Content-Type'=>'text/plain; charset=utf-8', 'Content-Length'=>length $body, 'Cache-Control'=>'no-store', 'Connection'=>'close',
    'X-Content-Type-Options'=>'nosniff', 'X-Frame-Options'=>'DENY', 'Cross-Origin-Resource-Policy'=>'same-origin', 'Referrer-Policy'=>'no-referrer', %h);
  binmode $c;
  print $c "HTTP/1.1 $code $words{$code}\r\n".join('', map { "$_: $h{$_}\r\n" } sort keys %h)."\r\n".$body;
  $c->flush;
}
sub slurp { my ($p) = @_; open(my $f, '<:raw', $p) or return undef; local $/; my $b = <$f>; close $f; return $b // '' }

sub serve {
  my ($c) = @_; binmode $c; my $in = '';
  while ($in !~ /\r\n\r\n/) { return if length $in > 32768; sysread($c, $in, 8192, length $in) or return }
  my ($top, $body) = split /\r\n\r\n/, $in, 2;
  my ($line, @rest) = split /\r\n/, $top;
  my %h; for (@rest) { $h{lc $1} = $2 if /^([^:\s]+):\s*(.*?)\s*$/ }
  my ($method, $url) = $line =~ m{^([A-Z]+) (/\S*) HTTP/1\.[01]$} or return answer($c, 400, 'bad request');
  # the right name, or another website could point its own name at this computer
  return answer($c, 403, 'wrong host') unless ($h{host} // '') eq "127.0.0.1:$port";
  my ($path, $query) = split /\?/, $url, 2; $query //= '';
  if ($path =~ m{^/stall/(hello|file)$}) {
    my $what = $1;
    # only our own pages: no other origin, and a header that other websites cannot send
    return answer($c, 403, 'wrong origin') if defined $h{origin} && $h{origin} ne $origin || ($h{'sec-fetch-site'} // 'same-origin') ne 'same-origin';
    if ($what eq 'hello') {
      return answer($c, 403, 'no') unless $method eq 'GET' && ($h{'x-stall'} // '') eq '1';
      return answer($c, 200, "{\"stall\":1,\"token\":\"$token\",\"cloud\":$cloud}", 'Content-Type'=>'application/json');
    }
    return answer($c, 403, 'wrong token') unless ($h{'x-stall'} // '') eq $token;
    # number 2 to 9 is only for when an earlier file cannot be read
    my ($n) = $query =~ /^n=([1-9])$/ or return answer($c, 400, 'which file');
    my $name = 'Space Runners visitors'.($n > 1 ? " $n" : '').'.xlsx';
    return get_file($c, $name) if $method eq 'GET';
    return put_file($c, $name, \%h, $body) if $method eq 'PUT';
    return answer($c, 405, 'no');
  }
  return answer($c, 405, 'no') unless $method eq 'GET' || $method eq 'HEAD';
  $path = '/index.html' if $path eq '/';
  $path =~ s/%20/ /g;
  my ($ext) = $path =~ /\.(\w+)$/;
  return answer($c, 404, 'not found') if $path !~ m{^(?:/[\w\- ][\w\- .]*)+$} || $path =~ m{\.\.|^/(?:stall|tests|node_modules)/}i || !$ext || !$types{lc $ext};
  my $real = realpath($root.$path);
  return answer($c, 404, 'not found') unless $real && index($real, "$root/") == 0 && -f $real;
  my $data = slurp($real); return answer($c, 404, 'not found') unless defined $data;
  answer($c, 200, $method eq 'HEAD' ? '' : $data, 'Content-Type'=>$types{lc $ext}, 'Content-Length'=>length $data, 'Cache-Control'=>'no-cache');
}
# Excel and LibreOffice leave these next to a file they have open
sub in_use { my ($name) = @_; return -e "$desktop/~\$$name" || -e "$desktop/.~lock.$name#" }
sub get_file {
  my ($c, $name) = @_; my $p = "$desktop/$name";
  return answer($c, 404, 'no file yet') unless -e $p;
  my $data = slurp($p); return answer($c, 500, 'cannot read') unless defined $data;
  answer($c, 200, $data, 'Content-Type'=>'application/octet-stream', 'X-Version'=>sha256_hex($data), 'X-Locked'=>in_use($name) ? 1 : 0);
}
sub put_file {
  my ($c, $name, $h, $body) = @_; my $p = "$desktop/$name"; my $size = $h->{'content-length'} // '';
  return answer($c, 400, 'no length') unless $size =~ /^\d{1,9}$/;
  return answer($c, 413, 'too large') if $size > $limit;
  while (length $body < $size) { sysread($c, $body, 65536, length $body) or return }
  return answer($c, 400, 'not an xlsx') unless length $body == $size && substr($body, 0, 4) eq "PK\3\4" && index(substr($body, -66000 < -length $body ? -length $body : -66000), "PK\5\6") >= 0
    && index($body, '[Content_Types].xml') >= 0 && index($body, 'xl/workbook.xml') >= 0;
  # one at a time. the lock goes away with this process
  open(my $lock, '<', __FILE__) or return answer($c, 500, 'no lock'); flock($lock, LOCK_EX);
  return answer($c, 423, 'open in another program') if in_use($name);
  my $old = -e $p ? slurp($p) : undef;
  return answer($c, 500, 'cannot read') if -e $p && !defined $old;
  return answer($c, 409, 'changed') if (defined $old ? sha256_hex($old) : 'none') ne ($h->{'x-version'} // '');
  if (defined $old) {
    # the file as it was before the first change of the day
    mkdir $backups unless -d $backups;
    (my $b = $name) =~ s/\.xlsx$/strftime(' %Y-%m-%d', localtime).'.xlsx'/e;
    if (!-e "$backups/$b") { copy($p, "$backups/$b.part") && rename("$backups/$b.part", "$backups/$b") or return answer($c, 500, 'no backup') }
  }
  my $tmp = "$desktop/.space-runners-$$.tmp";
  my $ok = open(my $f, '>:raw', $tmp);
  $ok &&= (print $f $body) && $f->flush && $f->sync && close $f;
  if ($ok && defined $old) { chmod((stat $p)[2] & 07777, $tmp) }
  if (!$ok || !rename($tmp, $p)) { my $why = $!; unlink $tmp; return answer($c, 500, "cannot write: $why") }
  answer($c, 200, 'saved', 'X-Version'=>sha256_hex($body));
}
