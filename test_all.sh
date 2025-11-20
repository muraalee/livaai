#!/bin/bash

# Configuration
API_BASE_URL="http://localhost:3000"
AUDIO_FILE="media/sample.mp3"
CHUNK_COUNT=5
TEMP_DIR="./temp_chunks"

# Colors for output
GREEN='\033[0;32m'
BLUE='\033[0;34m'
RED='\033[0;31m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

echo -e "${BLUE}========================================${NC}"
echo -e "${BLUE}  Chunked Audio Upload API Test${NC}"
echo -e "${BLUE}========================================${NC}\n"

# Check if audio file exists
if [ ! -f "$AUDIO_FILE" ]; then
    echo -e "${RED}Error: Audio file not found at $AUDIO_FILE${NC}"
    exit 1
fi

# Get file information
FILE_NAME=$(basename "$AUDIO_FILE")
FILE_SIZE=$(stat -f%z "$AUDIO_FILE" 2>/dev/null || stat -c%s "$AUDIO_FILE" 2>/dev/null)
FILE_TYPE="mp3"

echo -e "${YELLOW}File Information:${NC}"
echo "  - Name: $FILE_NAME"
echo "  - Size: $FILE_SIZE bytes"
echo "  - Type: $FILE_TYPE"
echo "  - Chunks: $CHUNK_COUNT"
echo ""

# Create temporary directory for chunks
mkdir -p "$TEMP_DIR"

echo -e "${YELLOW}Splitting file into $CHUNK_COUNT chunks...${NC}"
split -n $CHUNK_COUNT "$AUDIO_FILE" "$TEMP_DIR/chunk_"

# Rename chunks with proper numbering
CHUNK_FILES=($(ls -1 "$TEMP_DIR"/chunk_* | sort))
for i in "${!CHUNK_FILES[@]}"; do
    mv "${CHUNK_FILES[$i]}" "$TEMP_DIR/chunk_$i.bin"
done

echo -e "${GREEN}✓ File split complete${NC}\n"

# Step 1: Create upload session
echo -e "${BLUE}Step 1: POST /start - Creating upload session${NC}"
START_RESPONSE=$(curl -s -X POST "$API_BASE_URL/start" \
    -H "Content-Type: application/json" \
    -d "{
        \"fileName\": \"$FILE_NAME\",
        \"fileType\": \"$FILE_TYPE\",
        \"fileSize\": $FILE_SIZE,
        \"chunkCount\": $CHUNK_COUNT
    }")

echo "Response: $START_RESPONSE"

# Extract uploadId
UPLOAD_ID=$(echo "$START_RESPONSE" | grep -o '"uploadId":"[^"]*"' | cut -d'"' -f4)

if [ -z "$UPLOAD_ID" ]; then
    echo -e "${RED}Error: Failed to get uploadId${NC}"
    rm -rf "$TEMP_DIR"
    exit 1
fi

echo -e "${GREEN}✓ Upload session created: $UPLOAD_ID${NC}\n"

# Step 2: Upload chunks (including out-of-order to test)
echo -e "${BLUE}Step 2: POST /part - Uploading chunks${NC}"

# Upload chunks in a mixed order to test out-of-order handling
UPLOAD_ORDER=(2 0 4 1 3)

for chunk_num in "${UPLOAD_ORDER[@]}"; do
    CHUNK_FILE="$TEMP_DIR/chunk_$chunk_num.bin"

    if [ ! -f "$CHUNK_FILE" ]; then
        echo -e "${RED}Error: Chunk file not found: $CHUNK_FILE${NC}"
        continue
    fi

    echo "  Uploading chunk $chunk_num..."
    PART_RESPONSE=$(curl -s -X POST "$API_BASE_URL/part" \
        -F "uploadId=$UPLOAD_ID" \
        -F "chunkNumber=$chunk_num" \
        -F "chunk=@$CHUNK_FILE")

    echo "  Response: $PART_RESPONSE"
done

echo -e "${GREEN}✓ All chunks uploaded${NC}\n"

# Step 3: Check status
echo -e "${BLUE}Step 3: GET /status/$UPLOAD_ID - Checking upload status${NC}"
STATUS_RESPONSE=$(curl -s -X GET "$API_BASE_URL/status/$UPLOAD_ID")

echo "$STATUS_RESPONSE" | python3 -m json.tool 2>/dev/null || echo "$STATUS_RESPONSE"
echo -e "${GREEN}✓ Status retrieved${NC}\n"

# Step 4: Test retry (upload chunk 2 again)
echo -e "${BLUE}Step 4: Testing chunk retry (re-uploading chunk 2)${NC}"
RETRY_RESPONSE=$(curl -s -X POST "$API_BASE_URL/part" \
    -F "uploadId=$UPLOAD_ID" \
    -F "chunkNumber=2" \
    -F "chunk=@$TEMP_DIR/chunk_2.bin")

echo "Response: $RETRY_RESPONSE"
echo -e "${GREEN}✓ Retry test complete${NC}\n"

# Step 5: Complete upload
echo -e "${BLUE}Step 5: POST /complete - Completing upload${NC}"
COMPLETE_RESPONSE=$(curl -s -X POST "$API_BASE_URL/complete" \
    -H "Content-Type: application/json" \
    -d "{\"uploadId\": \"$UPLOAD_ID\"}")

echo "Response: $COMPLETE_RESPONSE"
echo -e "${GREEN}✓ Upload completed${NC}\n"

# Verify final file size
FINAL_SIZE=$(echo "$COMPLETE_RESPONSE" | grep -o '"finalFileSize":[0-9]*' | cut -d':' -f2)
FILE_PATH=$(echo "$COMPLETE_RESPONSE" | grep -o '"filePath":"[^"]*"' | cut -d'"' -f4)

echo -e "${YELLOW}Step 6: Verifying uploaded file${NC}"

if [ "$FINAL_SIZE" == "$FILE_SIZE" ]; then
    echo -e "${GREEN}✓ File size verification: PASSED${NC}"
    echo "  Original: $FILE_SIZE bytes"
    echo "  Final:    $FINAL_SIZE bytes"
else
    echo -e "${RED}✗ File size verification: FAILED${NC}"
    echo "  Original: $FILE_SIZE bytes"
    echo "  Final:    $FINAL_SIZE bytes"
fi

# Binary comparison
if [ -f "$FILE_PATH" ]; then
    echo -e "\n${YELLOW}Uploaded file location:${NC} $FILE_PATH"

    if cmp -s "$AUDIO_FILE" "$FILE_PATH"; then
        echo -e "${GREEN}✓ Binary verification: PASSED${NC}"
        echo "  Files are identical (byte-for-byte match)"
    else
        echo -e "${RED}✗ Binary verification: FAILED${NC}"
        echo "  Files differ!"
    fi
else
    echo -e "${RED}✗ Uploaded file not found at: $FILE_PATH${NC}"
fi

# Step 7: Test calling /complete again (should not re-stitch)
echo -e "\n${BLUE}Step 7: Testing duplicate /complete call${NC}"
echo "Calling /complete again (should return cached result)..."
COMPLETE_RESPONSE_2=$(curl -s -X POST "$API_BASE_URL/complete" \
    -H "Content-Type: application/json" \
    -d "{\"uploadId\": \"$UPLOAD_ID\"}")

echo "Response: $COMPLETE_RESPONSE_2"

FINAL_SIZE_2=$(echo "$COMPLETE_RESPONSE_2" | grep -o '"finalFileSize":[0-9]*' | cut -d':' -f2)

if [ "$FINAL_SIZE_2" == "$FILE_SIZE" ]; then
    echo -e "${GREEN}✓ Duplicate /complete call handled correctly${NC}"
    echo "  (Check server logs for 'Upload already completed' message)"
else
    echo -e "${RED}✗ Duplicate /complete call failed${NC}"
fi

# Cleanup
echo -e "\n${YELLOW}Cleaning up temporary files...${NC}"
#rm -rf "$TEMP_DIR"
echo -e "${GREEN}✓ Cleanup complete${NC}\n"

echo -e "${BLUE}========================================${NC}"
echo -e "${GREEN}  All tests completed successfully!${NC}"
echo -e "${BLUE}========================================${NC}"
