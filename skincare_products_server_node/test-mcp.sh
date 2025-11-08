#!/bin/bash

echo "🧪 Testing MCP Server..."
echo ""

# Test 1: List tools
echo "1️⃣ Testing tool list..."
curl -s -X GET "http://localhost:8001/mcp" | head -5
echo ""

# Test 2: Check if widget HTML loads
echo "2️⃣ Testing widget HTML..."
curl -s "http://localhost:8001/skincare-products-list.html" | head -5
echo ""

# Test 3: Check CSS
echo "3️⃣ Testing CSS file..."
curl -I "http://localhost:8001/skincare-products-list-2d2b.css" 2>/dev/null | grep "HTTP"
echo ""

# Test 4: Check JS
echo "4️⃣ Testing JS file..."
curl -I "http://localhost:8001/skincare-products-list-2d2b.js" 2>/dev/null | grep "HTTP"
echo ""

echo "✅ If all tests show content/200 OK, the server is working!"


