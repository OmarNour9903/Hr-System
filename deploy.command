#!/bin/bash
# Double-click to build and deploy Hr-System (hosting + Firestore rules/indexes).
cd "$(dirname "$0")"
{
  echo "=== $(date) ==="
  npm test && npm run build && npx -y firebase-tools deploy --only hosting,firestore
  echo "EXIT=$?"
} 2>&1 | tee deploy.log
