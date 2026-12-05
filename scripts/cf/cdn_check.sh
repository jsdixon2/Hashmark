#!/usr/bin/env bash
# Shows what Cloudflare's cache does with each kind of shared copy (TTL set by the edge Worker per object).
for k in sleeper/state/nfl sleeper/players/nfl/trending/add espn/scoreboard _status.json; do
  for i in 1 2; do echo "$k #$i $(curl -s -o /dev/null -D - https://cdn.hashmarkff.com/$k | grep -iE '^(cf-cache-status|cache-control|last-modified|age)' | tr -d '\r' | tr '\n' ' ')"; done; done
