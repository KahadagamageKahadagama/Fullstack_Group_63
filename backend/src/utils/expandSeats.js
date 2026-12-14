function expandSeats(rows) {
  const seats = [];
  for (const row of rows) {
    for (let n = 1; n <= row.seatCount; n++) {
      seats.push({ label: `${row.label}${n}`, seatClass: row.seatClass });
    }
  }
  return seats;
}

module.exports = expandSeats;