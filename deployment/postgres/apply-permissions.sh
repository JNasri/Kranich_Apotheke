#!/bin/sh
set -eu
exec psql --no-psqlrc --set ON_ERROR_STOP=1 --file /deployment/postgres/app-permissions.sql
