// Expands an auditorium's rows into individual seats. Each seat carries its
// own rowLabel explicitly, rather than making callers re-derive the row
// from the seat's label text (which breaks for multi-character row labels
// like "RW1", since "RW21" and "RW31" would both parse back as "RW").
function expandSeats(rows) {
  const seats = [];
  for (const row of rows) {
    const layout = row.layout || "standard";

    if (layout === "couples") {
      const pairCount = Math.ceil(row.seatCount / 2);
      for (let pair = 1; pair <= pairCount; pair++) {
        const remaining = row.seatCount - (pair - 1) * 2;
        const seatsInPair = Math.min(2, remaining);
        for (let s = 1; s <= seatsInPair; s++) {
          seats.push({ label: `${row.label}${pair}-${s}`, rowLabel: row.label, seatClass: row.seatClass, groupStart: s === 1 });
        }
      }
    } else if (layout === "center-aisle") {
      const half = Math.ceil(row.seatCount / 2);
      for (let n = 1; n <= row.seatCount; n++) {
        seats.push({ label: `${row.label}${n}`, rowLabel: row.label, seatClass: row.seatClass, groupStart: n === half + 1 });
      }
    } else {
      for (let n = 1; n <= row.seatCount; n++) {
        seats.push({ label: `${row.label}${n}`, rowLabel: row.label, seatClass: row.seatClass, groupStart: false });
      }
    }
  }
  return seats;
}

module.exports = expandSeats;