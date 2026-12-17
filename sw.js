// Service Worker: เก็บไฟล์ของแอปและไลบรารีภายนอกไว้ในเครื่อง เพื่อให้เปิดได้แม้เน็ตหลุด
// เมื่อแก้ไขไฟล์ในโปรแกรม ให้เพิ่มเลขเวอร์ชันในชื่อ CACHE_NAME เพื่อให้เครื่องดึงของใหม่
const CACHE_NAME = 'noodle-accounting-v14';

const LOCAL_ASSETS = [
  './',
  './index.html',
  './manifest.json',
  './icons/icon-192.png',
  './icons/icon-512.png'
];

const EXTERNAL_ASSETS = [
  'https://cdn.tailwindcss.com',
  'https://cdn.jsdelivr.net/npm/chart.js',
  'https://fonts.googleapis.com/css2?family=Prompt:wght@300;400;500;600;700&display=swap'
];

self.addEventListener('install', (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE_NAME);
    await cache.addAll(LOCAL_ASSETS);
    // ไลบรารีจาก CDN ตอบกลับแบบ opaque จึงใช้ no-cors และไม่ให้การติดตั้งล้มเหลวถ้าโหลดไม่ได้
    await Promise.all(EXTERNAL_ASSETS.map(async (url) => {
      try {
        const res = await fetch(url, { mode: 'no-cors' });
        await cache.put(url, res);
      } catch (e) { /* ข้ามไปถ้าโหลดไม่ได้ตอนติดตั้ง */ }
    }));
    self.skipWaiting();
  })());
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)));
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  // รับเฉพาะ GET และไม่แตะการซิงก์กับ Google Apps Script เพื่อให้ข้อมูลเป็นปัจจุบันเสมอ
  if (req.method !== 'GET') return;
  if (new URL(req.url).hostname.includes('script.google.com')) return;

  event.respondWith((async () => {
    const cache = await caches.open(CACHE_NAME);
    try {
      // เน็ตมาก่อน ถ้าได้ก็เก็บสำเนาใหม่ไว้
      const net = await fetch(req);
      if (net && (net.ok || net.type === 'opaque')) cache.put(req, net.clone());
      return net;
    } catch (err) {
      // ไม่มีเน็ต ใช้ไฟล์ที่เก็บไว้
      const hit = await cache.match(req);
      if (hit) return hit;
      if (req.mode === 'navigate') {
        const home = await cache.match('./index.html');
        if (home) return home;
      }
      throw err;
    }
  })());
});
