(function () {
  'use strict';
  const canvas = document.getElementById('tinyball-canvas');
  const context = canvas && canvas.getContext('2d');
  if (!context) return;
  const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
  let frame;
  let last = 0;
  const points = Array.from({ length: 15 }, () => ({
    x: Math.random() * window.innerWidth, y: Math.random() * window.innerHeight,
    radius: 2 + Math.random() * 13, dx: (Math.random() - 0.5) * 30, dy: (Math.random() - 0.5) * 30
  }));
  function resize() { canvas.width = window.innerWidth; canvas.height = window.innerHeight; }
  function paint(now) {
    const elapsed = last ? Math.min((now - last) / 1000, 0.05) : 0;
    last = now;
    const rgb = document.body.dataset.theme === 'dark' ? '255,255,255' : '0,0,0';
    context.clearRect(0, 0, canvas.width, canvas.height);
    context.fillStyle = `rgba(${rgb},0.05)`;
    for (const point of points) {
      point.x = (point.x + point.dx * elapsed + canvas.width) % canvas.width;
      point.y = (point.y + point.dy * elapsed + canvas.height) % canvas.height;
      context.beginPath();
      context.arc(point.x, point.y, point.radius, 0, Math.PI * 2);
      context.fill();
    }
    for (let i = 0; i < points.length; i++) {
      for (let j = i + 1; j < points.length; j++) {
        const distance = Math.hypot(points[i].x - points[j].x, points[i].y - points[j].y);
        const opacity = Math.min(0.03, 7 / Math.max(distance, 1) - 0.009);
        if (opacity <= 0) continue;
        context.strokeStyle = `rgba(${rgb},${opacity})`;
        context.beginPath();
        context.moveTo(points[i].x, points[i].y);
        context.lineTo(points[j].x, points[j].y);
        context.stroke();
      }
    }
    frame = requestAnimationFrame(paint);
  }
  function followVisibility() {
    cancelAnimationFrame(frame);
    last = 0;
    canvas.hidden = motion.matches;
    canvas.style.display = motion.matches ? 'none' : 'block';
    if (!motion.matches && !document.hidden) frame = requestAnimationFrame(paint);
  }
  resize();
  window.addEventListener('resize', resize);
  motion.addEventListener('change', followVisibility);
  document.addEventListener('visibilitychange', followVisibility);
  followVisibility();
}());
