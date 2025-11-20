#!/bin/bash

# Test script for incomplete upload scenario
# This tests that /complete fails when not all chunks are uploaded

API_BASE_URL="http://localhost:3000"
AUDIO_FILE="media/sample.mp3"
CHUNK_COUNT=5

GREEN='\033[0;32m'
RED='\033[0;31m'
YELLOW='\033[1;33m'
NC='\033[0m'

echo -e "${YELLOW}Testing incomplete upload scenario...${NC}\n"

# Get file info
FILE_NAME=$(basename "$AUDIO_FILE")
FILE_SIZE=$(stat -f%z "$AUDIO_FILE" 2>/dev/null || stat -c%s "$AUDIO_FILE" 2>/dev/null)

# Step 1: Create session
echo "1. Creating upload session..."
START_RESPONSE=$(curl -s -X POST "$API_BASE_URL/start" \
    -H "Content-Type: application/json" \
    -d "{
        \"fileName\": \"$FILE_NAME\",
        \"fileType\": \"mp3\",
        \"fileSize\": $FILE_SIZE,
        \"chunkCount\": $CHUNK_COUNT
    }")

UPLOAD_ID=$(echo "$START_RESPONSE" | grep -o '"uploadId":"[^"]*"' | cut -d'"' -f4)
echo "Upload ID: $UPLOAD_ID"

# Step 2: Try to complete WITHOUT uploading any chunks
echo -e "\n2. Attempting to complete upload with 0 chunks uploaded..."
COMPLETE_RESPONSE=$(curl -s -X POST "$API_BASE_URL/complete" \
    -H "Content-Type: application/json" \
    -d "{\"uploadId\": \"$UPLOAD_ID\"}")

echo "Response: $COMPLETE_RESPONSE"

if echo "$COMPLETE_RESPONSE" | grep -q "incomplete"; then
    echo -e "${GREEN}✓ Test PASSED: API correctly rejected incomplete upload${NC}"
else
    echo -e "${RED}✗ Test FAILED: API should have rejected incomplete upload${NC}"
fi

# Step 3: Check status
echo -e "\n3. Checking status..."
curl -s -X GET "$API_BASE_URL/status/$UPLOAD_ID" | python3 -m json.tool 2>/dev/null

echo -e "\n${YELLOW}Test complete${NC}"
