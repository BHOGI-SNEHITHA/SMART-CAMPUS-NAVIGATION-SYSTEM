/**
 * Lightweight Server-Sent Events (SSE) broadcaster for real-time updates:
 *  - Faculty cabin availability changes
 */

const facultyStatusClients = new Set();

function writeSse(res, event, data) {
  try {
    res.write(`event: ${event}\n`);
    res.write(`data: ${JSON.stringify(data)}\n\n`);
  } catch {
    // Broken pipe handled on close event
  }
}

export function initSseHeaders(res) {
  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache, no-transform');
  res.setHeader('Connection', 'keep-alive');
  res.setHeader('X-Accel-Buffering', 'no');
  if (typeof res.flushHeaders === 'function') {
    res.flushHeaders();
  }
}

export function subscribeFacultyStatus(req, res) {
  initSseHeaders(res);
  facultyStatusClients.add(res);
  writeSse(res, 'connected', { ok: true, ts: new Date().toISOString() });

  const heartbeat = setInterval(() => {
    try {
      res.write(': ping\n\n');
    } catch {
      clearInterval(heartbeat);
      facultyStatusClients.delete(res);
    }
  }, 25000);

  req.on('close', () => {
    clearInterval(heartbeat);
    facultyStatusClients.delete(res);
  });
}

export function broadcastFacultyStatusUpdate(payload) {
  for (const client of facultyStatusClients) {
    writeSse(client, 'faculty_status', payload);
  }
}
