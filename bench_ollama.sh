#!/usr/bin/env bash

MODEL="phi4-mini"
PROMPT="Explain in detail how a hash map works internally."

THREADS_LIST=(2 4 6)
CTX_LIST=(1024 2048)

echo "model,threads,ctx,time_sec,tokens,token_per_sec"

for t in "${THREADS_LIST[@]}"; do
  for ctx in "${CTX_LIST[@]}"; do

    START=$(date +%s.%N)

    RESPONSE=$(curl -s http://localhost:11434/api/generate -d "{
      \"model\": \"$MODEL\",
      \"prompt\": \"$PROMPT\",
      \"options\": {
        \"num_thread\": $t,
        \"num_ctx\": $ctx
      }
    }")

    END=$(date +%s.%N)

    TIME=$(echo "$END - $START" | bc)

    TEXT=$(echo "$RESPONSE" | jq -r '.response')

    TOKENS=$(echo "$TEXT" | wc -w)

    TPS=$(echo "$TOKENS / $TIME" | bc -l)

    echo "$MODEL,$t,$ctx,$TIME,$TOKENS,$TPS"

  done
done