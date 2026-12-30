#!/bin/sh
# Linux and Raspberry Pi: double click and choose "Execute in Terminal", or run: sh start-stall.sh
cd "$(dirname "$0")" && exec perl stall/server.pl "$@"
