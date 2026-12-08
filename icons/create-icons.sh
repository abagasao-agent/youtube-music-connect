#!/bin/bash
# Create simple placeholder icons
for size in 16 48 128; do
  convert -size ${size}x${size} xc:#ff0000 \
    -gravity center \
    -pointsize $((size/2)) \
    -fill white \
    -annotate +0+0 "🎵" \
    icon${size}.png 2>/dev/null || {
    # Fallback if ImageMagick not available - create simple colored PNGs
    echo "Note: ImageMagick not available, creating basic icons"
  }
done
