// หมวดการสอบ: กลางภาค · ปลายภาค · นอกตาราง (แยกหน้ากัน แต่เก็บข้อมูลที่เดิม)
export const KINDS = {
  mid: { name: 'สอบกลางภาค', short: 'กลางภาค', cat: 'mid' },
  final: { name: 'สอบปลายภาค', short: 'ปลายภาค', cat: 'final' },
  quiz: { name: 'สอบนอกตาราง', short: 'นอกตาราง', cat: 'quiz' },
};
export const CATS = { mid: 'สอบกลางภาค', final: 'สอบปลายภาค', quiz: 'สอบย่อย', work: 'งาน/การบ้าน', ex: 'แบบฝึกหัด', att: 'จิตพิสัย' };
const byTitle = (t) => (/ปลายภาค/.test(t || '') ? 'final' : /กลางภาค/.test(t || '') ? 'mid' : '');
// ชุดเก่าที่ยังไม่มีหมวด → ดูจากชื่อ
export const kindOf = (x) => (KINDS[x?.kind] ? x.kind : byTitle(x?.title) || 'quiz');
// ตอนสร้างใหม่: ชื่อบอกหมวดชัด (เช่น "สอบปลายภาค") ใช้ตามชื่อ ไม่งั้นใช้หมวดของหน้าที่เปิดอยู่
export const kindFor = (title, page) => byTitle(title) || page || 'quiz';
const loc = new URLSearchParams(location.search).has('local');
export const link = (u) => (loc ? u + (u.includes('?') ? '&' : '?') + 'local=1' : u);
