#!/bin/sh
# double click on a Mac
cd "$(dirname "$0")" && exec /usr/bin/perl stall/server.pl "$@"
