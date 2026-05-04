const express = require('express');
const router = express.Router();

router.get('/roster-member.json', (req, res) => {
  res.json({
    "roster": [
      {
        "id": 1,
        "name": "John Doe",
        "role": "Artist"
      },
      {
        "id": 2,
        "name": "Jane Doe",
        "role": "Venue"
      }
    ]
  });
});

module.exports = router;
