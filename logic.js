'use strict';
/* Câu Cá Chill — toàn bộ dữ liệu + logic thuần (không DOM), test được bằng Node.
   Mọi hàm nhận state và sửa trực tiếp; rng/now truyền vào để test xác định. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.CC = factory();
})(typeof self !== 'undefined' ? self : this, function () {

var RARITIES = [
  { name: 'Thường',        color: '#9fb7c9', weight: 58, priceMul: 1,   exp: 10, strength: 0.55 },
  { name: 'Khá',           color: '#4fc98a', weight: 24, priceMul: 2.4, exp: 18, strength: 0.8 },
  { name: 'Hiếm',          color: '#3fa9f5', weight: 11, priceMul: 6,   exp: 34, strength: 1.1 },
  { name: 'Sử Thi',        color: '#b06df0', weight: 5,  priceMul: 15,  exp: 70, strength: 1.45 },
  { name: 'Huyền Thoại',   color: '#ffb52e', weight: 2,  priceMul: 42,  exp: 160, strength: 1.85 }
];
var RARITY_BY_INDEX = [0,0,0,0,0,1,1,1,2,2,3,4];

/* Mỗi địa điểm: bảng màu cảnh riêng + 12 loài (5 Thường, 3 Khá, 2 Hiếm, 1 Sử Thi, 1 Huyền Thoại).
   fish: [tên, màu thân, màu bụng/vây, cỡ cơ bản cm] */
var LOCATIONS = [
  { id:'ao', name:'Ao Làng', level:1, priceMul:1, desc:'Ao nhỏ sau làng, nước lặng, cá hiền.',
    sky:['#8fd3f4','#dff6ff'], far:'#6db98a', near:'#3f8f5f', water:['#37b6c9','#16697e'],
    sand:'#e8d29a', accent:'#ff8fab', kind:'pond',
    fish:[
      ['Cá Rô Đồng','#7a9e6e','#d8e6c3',16],['Cá Diếc Nhỏ','#b8c4c9','#eef4f2',14],
      ['Cá Chép Vàng Nhạt','#d9a84e','#f6dfae',30],['Cá Mè Hoa','#93a7b8','#dfe9ee',34],
      ['Cá Trắm Cỏ','#6f9a72','#cfe3c8',40],['Cá Quả Nhỏ','#5d6e5a','#a9bfa0',36],
      ['Cá Trê Râu Dài','#6b5b73','#b3a3bd',38],['Cá Bống Cát','#c2a06b','#ecd9b4',12],
      ['Cá Chép Đỏ Ao','#e05a4e','#ffb3a0',32],['Cá Lóc Đêm','#3c4a63','#7d92b5',44],
      ['Cá Koi Ba Màu','#f2ede4','#e05a4e',46],['Cụ Chép Trăm Tuổi','#c98a2d','#ffe3a3',88]] },
  { id:'suoi', name:'Suối Trong', level:3, priceMul:1.8, desc:'Suối đá trong veo, cá nhanh và lanh.',
    sky:['#7ec8f7','#e6fbff'], far:'#5d8fb8', near:'#2f6f6a', water:['#4fd1d9','#0f6f8c'],
    sand:'#cfd8d3', accent:'#7ee0c2', kind:'stream',
    fish:[
      ['Cá Suối Bạc','#c7d6de','#ffffff',13],['Cá Bống Đá','#8a7f72','#d5cabd',11],
      ['Cá Mương Trong','#a8c8d8','#e8f6fa',15],['Cá Chày Suối','#7fa3a1','#cfe8e2',22],
      ['Cá Vây Hồng','#b9cdd6','#ff9eb5',17],['Cá Hồi Suối Nhỏ','#d88f6a','#f7d3b8',26],
      ['Cá Chạch Đá','#77685a','#c4b29a',19],['Cá Lam Ngọc','#4a7fc9','#a9cdf2',18],
      ['Cá Hồi Cầu Vồng Suối','#5f9e8f','#ff9d7a',34],['Cá Mắt Trăng','#39466e','#9fb4e8',20],
      ['Cá Ngọc Bích','#1fae9c','#b8f2e4',28],['Thần Suối Bạc','#dfe9f5','#8fd0ff',62]] },
  { id:'hosen', name:'Hồ Sen', level:6, priceMul:3.2, desc:'Hồ sen thơm, cá đẹp dưới lá sen.',
    sky:['#a5ddf5','#fff3e0'], far:'#7bbf8e', near:'#3d8a63', water:['#2fa8a0','#0f5f66'],
    sand:'#e5d3a1', accent:'#ff7fa5', kind:'lotus',
    fish:[
      ['Cá Sặc Bướm','#8fb8c9','#f2c14e',12],['Cá Cờ Ruộng','#7a8fc9','#ff8f6b',9],
      ['Cá Rô Phi Hồng','#d99a8a','#f6d7c8',24],['Cá Thát Lát','#a9b3a4','#e3ead9',30],
      ['Cá Mè Vinh','#b5c2b8','#eef2e4',26],['Cá Tai Tượng Nhỏ','#c96f4a','#f2c9a8',28],
      ['Cá Chép Sen','#d98cb3','#ffe0ec',34],['Cá Bảy Màu Hoang','#6a7fd0','#ffb52e',8],
      ['Cá Cờ Đuôi Lửa','#39466e','#ff5a3c',11],['Cá U Linh Hồ Sen','#4a3d6e','#b39df0',26],
      ['Cá Koi Hoa Sen','#fff1f4','#ff7fa5',52],['Nàng Sen Trắng','#f7f3e8','#ffd9e4',70]] },
  { id:'song', name:'Sông Lớn', level:10, priceMul:5.5, desc:'Dòng sông rộng, cá to và khỏe.',
    sky:['#86bde8','#fdeeda'], far:'#6a86a8', near:'#3a6b57', water:['#2f8fae','#123f63'],
    sand:'#d9c08d', accent:'#f2a541', kind:'river',
    fish:[
      ['Cá Ba Sa','#9db3c4','#e2edf4',48],['Cá Hú Nhỏ','#7d8fa3','#c8d6e2',42],
      ['Cá Vồ Cờ','#6e7f8f','#b9c9d6',55],['Cá Chốt Sông','#8a7a68','#d3c2a8',20],
      ['Cá Lăng Vàng','#c9a34e','#f2dfae',46],['Cá Leo Sông','#5f7268','#a9c2b2',58],
      ['Cá Cóc Sông','#7a6a55','#c9b48f',40],['Cá Ngát Râu Bạc','#4f5d75','#9db0cc',52],
      ['Cá Hô Nhỏ','#a34e3d','#e8a98a',66],['Cá Chình Đêm','#2f3648','#6a7a9c',72],
      ['Cá Tra Dầu Khổng','#7d93a8','#d6e4ee',120],['Ông Sông Cổ','#3d5a73','#f2c14e',180]] },
  { id:'bien', name:'Bờ Biển', level:15, priceMul:9, desc:'Cầu cảng gỗ, cá biển sặc sỡ.',
    sky:['#6fc3f0','#fff0d6'], far:'#4a7fb5', near:'#2e6b8a', water:['#1fa8c9','#0a4a75'],
    sand:'#f0dcab', accent:'#ff7a59', kind:'sea',
    fish:[
      ['Cá Nục Bạc','#7fa8c4','#e6f2f8',22],['Cá Cơm Biển','#b9d2de','#ffffff',10],
      ['Cá Thu Nhỏ','#4a6e8f','#b9d2e4',44],['Cá Hồng Biển','#e07a6b','#ffd0c2',36],
      ['Cá Mú Sao','#8a5a4a','#e8c9a8',40],['Cá Chim Trắng','#c4d4de','#ffffff',30],
      ['Cá Ngừ Vây Vàng','#2f4a75','#f2c14e',80],['Cá Hề Rạn San Hô','#ff7a2e','#ffffff',9],
      ['Cá Bướm Vàng','#f2c14e','#39466e',16],['Cá Đèn Lồng Biển','#26304d','#6ee7ff',18],
      ['Cá Kiếm Nhỏ','#3d5a8f','#a9cdf2',130],['Vua Biển Xanh','#14406e','#ffd76e',210]] },
  { id:'trang', name:'Hồ Trăng', level:22, priceMul:16, desc:'Hồ trên cao, cá kỳ ảo dưới trăng.',
    sky:['#2b3a6e','#7a6bb5'], far:'#3d4470', near:'#26305a', water:['#2a4a8f','#101c42'],
    sand:'#8a86a8', accent:'#c9b8ff', kind:'moon',
    fish:[
      ['Cá Bạc Hồ Cao','#c9d2e8','#ffffff',18],['Cá Tím Nhạt','#9a8ac9','#e2d9f7',16],
      ['Cá Sao Nhỏ','#4a5a8f','#ffd76e',12],['Cá Sương Mù','#a8b4cc','#e8eef7',22],
      ['Cá Lam Đêm','#33507d','#8fb8e8',24],['Cá Hồng Hoàng Hôn','#c96a7d','#ffd0d8',26],
      ['Cá Vảy Ngọc Trai','#e2d9ec','#b8a8e0',28],['Cá Đom Đóm','#2f3a5e','#b8f28f',14],
      ['Cá Trăng Khuyết','#d9d2f0','#6a5aa8',34],['Cá Mộng Mơ','#6a4a9c','#ff9ed2',36],
      ['Cá Ngân Hà','#1c2447','#8fd0ff',58],['Nữ Hoàng Trăng','#f2ecff','#c9a8ff',96]] }
];

var SPECIES = [], SPECIES_BY_ID = {};
LOCATIONS.forEach(function (loc, li) {
  loc.fish.forEach(function (f, i) {
    var sp = { id: loc.id + i, loc: li, index: i, name: f[0], body: f[1], fin: f[2],
      baseSize: f[3], rarity: RARITY_BY_INDEX[i], night: (i === 9 || i === 10 || loc.kind === 'moon') };
    SPECIES.push(sp); SPECIES_BY_ID[sp.id] = sp;
  });
});

var RODS = [
  { id:'tre',   name:'Cần Tre Làng',      price:0,     power:1.0,  safe:0,  rare:0,    color:'#a97c50', desc:'Cần tre ông cho, nhẹ mà bền.' },
  { id:'go',    name:'Cần Gỗ Sồi',        price:150,   power:1.18, safe:3,  rare:0.03, color:'#8a5a35', desc:'Chắc tay hơn, kéo cá nhanh hơn.' },
  { id:'soi',   name:'Cần Sợi Thủy Tinh', price:600,   power:1.38, safe:6,  rare:0.07, color:'#3fa9f5', desc:'Dẻo, khó gãy, vùng an toàn rộng.' },
  { id:'carbon',name:'Cần Carbon',        price:1800,  power:1.62, safe:9,  rare:0.12, color:'#39424f', desc:'Nhẹ tênh, cá to cũng không ngán.' },
  { id:'sen',   name:'Cần Hoa Sen',       price:4500,  power:1.9,  safe:12, rare:0.18, color:'#ff7fa5', desc:'Khắc hoa sen, cá đẹp tự tìm đến.' },
  { id:'song',  name:'Cần Sóng Biển',     price:11000, power:2.25, safe:15, rare:0.26, color:'#1fa8c9', desc:'Sinh ra cho cá biển khổng lồ.' },
  { id:'vang',  name:'Cần Mạ Vàng',       price:28000, power:2.7,  safe:18, rare:0.36, color:'#f2b52e', desc:'Lấp lánh dưới nắng, cá hiếm mê.' },
  { id:'trang', name:'Cần Ánh Trăng',     price:70000, power:3.3,  safe:22, rare:0.52, color:'#c9b8ff', desc:'Truyền thuyết của các cần thủ.' }
];
var BAITS = [
  { id:'giun',  name:'Giun Đất',       price:0,    pack:0,  bite:0,    rare:0,    desc:'Miễn phí, dùng mãi không hết.' },
  { id:'com',   name:'Cơm Nguội',      price:30,   pack:20, bite:0.15, rare:0.04, desc:'Cá ao khoái, cắn nhanh hơn.' },
  { id:'tom',   name:'Tôm Nhỏ',        price:120,  pack:20, bite:0.25, rare:0.10, desc:'Mùi thơm, dụ cá khá.' },
  { id:'sau',   name:'Sâu Béo',        price:350,  pack:20, bite:0.35, rare:0.18, desc:'Béo ngậy, cá hiếm khó cưỡng.' },
  { id:'gia',   name:'Mồi Giả Lấp Lánh',price:900, pack:20, bite:0.45, rare:0.30, desc:'Nhấp nháy như cá mồi thật.' },
  { id:'sao',   name:'Mồi Bụi Sao',    price:2600, pack:20, bite:0.55, rare:0.50, desc:'Phát sáng trong đêm, cực phẩm.' }
];
/* Nâng cấp theo cấp: giỏ, dây, lưỡi, bùa may, lưới */
var UPGRADES = {
  basket: { name:'Giỏ Cá', icon:'upgrade-basket', max:6, prices:[200,600,1500,4000,10000,25000],
    desc:function(l){ return 'Sức chứa ' + basketCap(l) + ' → ' + basketCap(l+1) + ' con'; } },
  line:   { name:'Dây Câu', icon:'upgrade-line', max:5, prices:[250,800,2200,6000,16000],
    desc:function(){ return 'Vùng lực căng an toàn +4 mỗi cấp, khó đứt dây'; } },
  hook:   { name:'Lưỡi Câu', icon:'upgrade-hook', max:5, prices:[250,800,2200,6000,16000],
    desc:function(){ return 'Kéo cá nhanh +8% mỗi cấp'; } },
  charm:  { name:'Bùa May Mắn', icon:'upgrade-charm', max:5, prices:[500,1500,4000,11000,30000],
    desc:function(){ return 'Tỉ lệ cá hiếm +6% mỗi cấp'; } },
  net:    { name:'Lưới Bị Động', icon:'upgrade-net', max:5, prices:[400,1200,3500,9000,22000],
    desc:function(l){ return 'Có ' + (l+1) + ' → ' + (l+2) + ' lưới, đặt mỗi nơi 1 cái'; } }
};
function basketCap(l) { return 12 + l * 8; }
function tankCap(l) { return 6 + l * 4; }
var TANK_PRICES = [800, 2500, 7000, 18000, 45000];

var TANK_DECOR = [
  { id:'rong', name:'Rong Xanh', price:150 }, { id:'da', name:'Đá Cuội', price:250 },
  { id:'sanh', name:'San Hô Hồng', price:700 }, { id:'ruong', name:'Rương Kho Báu', price:1500 },
  { id:'sui', name:'Máy Sủi Bọt', price:2200 }, { id:'lau', name:'Lâu Đài Nhỏ', price:5000 },
  { id:'sen', name:'Hoa Sen Nổi', price:900 }, { id:'den', name:'Đèn Sao Biển', price:9000 }
];
var TANK_BGS = [
  { id:'xanh', name:'Xanh Mát', price:0, top:'#3fb8d9', bot:'#0d5a80', sand:'#eed9a4' },
  { id:'sen', name:'Hồ Sen', price:600, top:'#3ec9b0', bot:'#0f665e', sand:'#e5d3a1' },
  { id:'hoang', name:'Hoàng Hôn', price:1800, top:'#f2a56b', bot:'#5a3d75', sand:'#e8c39a' },
  { id:'dem', name:'Đêm Sao', price:4000, top:'#33507d', bot:'#101c42', sand:'#8a86a8' },
  { id:'hong', name:'Kẹo Hồng', price:8000, top:'#ff9ed2', bot:'#8f4a9c', sand:'#ffe0ec' }
];
var CORNER = [
  { id:'ghe', name:'Ghế Gỗ Êm', price:300, level:2 },
  { id:'o', name:'Ô Che Nắng', price:900, level:4 },
  { id:'den', name:'Đèn Lồng', price:1600, level:6 },
  { id:'cay', name:'Cây Hoa Anh Đào', price:3500, level:9 },
  { id:'tham', name:'Thảm Picnic + Giỏ Trà', price:6000, level:12 },
  { id:'leu', name:'Lều Chill', price:14000, level:16 }
];
var TRASH = ['Chiếc Ủng Cũ','Lon Nước Rỗng','Cành Cây Khô','Chai Nhựa','Bánh Xe Đạp Cũ','Mũ Rơm Rách'];
var CAT_NAMES = 'Mochi';
var FISH_NAMES = ['Bé Bơi','Mập','Lấp Lánh','Chill','Bong Bóng','Ngọc','Sóng','Mây','Trăng','Nắng',
  'Kẹo','Bơ','Sữa','Hạt Dẻ','Phiêu','Lặng','Xinh','Cưng','Bé Ba','Út'];

var QUEST_POOL = [
  { id:'catch', metric:'catch', target:8,  text:'Câu 8 con cá', coins:120, exp:30 },
  { id:'rare',  metric:'rare',  target:2,  text:'Câu 2 cá Hiếm trở lên', coins:220, exp:50 },
  { id:'sell',  metric:'sell',  target:6,  text:'Bán 6 con cá', coins:100, exp:25 },
  { id:'cast',  metric:'cast',  target:12, text:'Quăng cần 12 lần', coins:80, exp:20 },
  { id:'pet',   metric:'pet',   target:3,  text:'Vuốt mèo Mochi 3 lần', coins:60, exp:15 },
  { id:'feed',  metric:'feed',  target:1,  text:'Cho bể cá ăn 1 lần', coins:90, exp:20 },
  { id:'coins', metric:'coins', target:400,text:'Kiếm 400 xu', coins:150, exp:35 },
  { id:'tank',  metric:'tank',  target:1,  text:'Thu xu từ bể cá 1 lần', coins:90, exp:20 }
];
var ACHIEVEMENTS = [
  { id:'c10', name:'Tập Tành Câu Cá', text:'Câu 10 con cá', key:'caught', target:10, coins:150 },
  { id:'c100', name:'Cần Thủ Quen Mặt', text:'Câu 100 con cá', key:'caught', target:100, coins:800 },
  { id:'c500', name:'Lão Làng Bờ Nước', text:'Câu 500 con cá', key:'caught', target:500, coins:4000 },
  { id:'c2000', name:'Huyền Thoại Bờ Hồ', text:'Câu 2000 con cá', key:'caught', target:2000, coins:20000 },
  { id:'s10', name:'Sổ Tay Mở Đầu', text:'Gặp 10 loài cá', key:'species', target:10, coins:300 },
  { id:'s30', name:'Nhà Sưu Tầm', text:'Gặp 30 loài cá', key:'species', target:30, coins:1500 },
  { id:'s60', name:'Bách Khoa Cá', text:'Gặp 60 loài cá', key:'species', target:60, coins:8000 },
  { id:'s72', name:'Trọn Bộ 72 Loài', text:'Gặp đủ 72 loài cá', key:'species', target:72, coins:50000 },
  { id:'l5', name:'Lên Tay', text:'Đạt cấp 5', key:'level', target:5, coins:400 },
  { id:'l15', name:'Cần Thủ Chuyên Nghiệp', text:'Đạt cấp 15', key:'level', target:15, coins:3000 },
  { id:'l25', name:'Bậc Thầy Câu Cá', text:'Đạt cấp 25', key:'level', target:25, coins:15000 },
  { id:'gold', name:'Chạm Vào Vàng', text:'Câu 1 cá Vàng', key:'golden', target:1, coins:1000 },
  { id:'rain', name:'Cầu Vồng Dưới Nước', text:'Câu 1 cá Cầu Vồng', key:'rainbow', target:1, coins:5000 },
  { id:'leg', name:'Gặp Huyền Thoại', text:'Câu 1 cá Huyền Thoại', key:'legendary', target:1, coins:6000 },
  { id:'tank5', name:'Chủ Bể Cá', text:'Nuôi 5 cá trong bể', key:'tankFish', target:5, coins:600 },
  { id:'breed', name:'Đón Cá Con', text:'Nhân giống thành công 1 lần', key:'bred', target:1, coins:1200 },
  { id:'cat', name:'Bạn Thân Của Mochi', text:'Thân thiết với mèo đạt 50', key:'bond', target:50, coins:1000 },
  { id:'rich', name:'Rủng Rỉnh', text:'Kiếm tổng 20.000 xu', key:'coinsEarned', target:20000, coins:4000 }
];
var TITLES = [
  { level:1, name:'Người Mới Bên Ao' }, { level:3, name:'Cần Thủ Tập Sự' },
  { level:6, name:'Bạn Của Hồ Sen' }, { level:10, name:'Tay Câu Sông Lớn' },
  { level:15, name:'Kẻ Săn Cá Biển' }, { level:22, name:'Người Gác Hồ Trăng' },
  { level:30, name:'Huyền Thoại Chill' }
];

function clamp(v, a, b) { return v < a ? a : (v > b ? b : v); }
function hash(n) { var x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); }
function expNeed(level) { return Math.round(50 + (level - 1) * 42 + Math.pow(level - 1, 1.7) * 6); }

function newState(now) {
  return {
    version: 1, coins: 80, level: 1, exp: 0, loc: 0,
    rod: 'tre', rods: ['tre'], bait: 'giun', baits: {},
    upgrades: { basket:0, line:0, hook:0, charm:0, net:0 },
    basket: [], collection: {},
    tank: { level:0, fish:[], food:80, clean:90, decor:[], bg:'xanh', bgs:['xanh'],
            pending:0, breedReady:0 },
    cat: { bond: 0, lastPet: 0 }, corner: [],
    nets: {}, quests: { date:'', ids:[], claimed:[] }, daily: {},
    claimedAch: [], settings: { music:true, sfx:true, fx:true },
    tutorialSeen: false, created: now, lastTick: now, playSeconds: 0,
    stats: { caught:0, casts:0, sold:0, coinsEarned:0, golden:0, rainbow:0, legendary:0,
             rare:0, bred:0, escaped:0, snapped:0, treasure:0, trash:0, netFish:0,
             biggest:0, biggestName:'', bestRarity:-1, bestName:'' }
  };
}

/* ---------- Môi trường: ngày/đêm, thời tiết, sự kiện ----------
   1 ngày trong game = 8 phút thật; thời tiết đổi mỗi 3 phút. */
var DAY_MS = 8 * 60 * 1000, WEATHER_MS = 3 * 60 * 1000;
function envAt(now) {
  var t = ((now % DAY_MS) + DAY_MS) % DAY_MS / DAY_MS;      // 0..1
  var hour = t * 24;
  var night = hour < 5.5 || hour >= 19;
  var dusk = (hour >= 17 && hour < 19) || (hour >= 5.5 && hour < 7.5);
  var slot = Math.floor(now / WEATHER_MS);
  var r = hash(slot);
  var weather = r < 0.5 ? 'nang' : (r < 0.78 ? 'may' : 'mua');
  var event = null;
  if (weather === 'mua' && hash(slot * 7 + 3) < 0.4) event = 'muaca';
  var dayNo = Math.floor(now / DAY_MS);
  if (night && dayNo % 3 === 0) event = 'trangtron';
  return { hour: hour, night: night, dusk: dusk, weather: weather, event: event,
           weatherEnds: (slot + 1) * WEATHER_MS };
}
var WEATHER_NAME = { nang:'Nắng đẹp', may:'Nhiều mây', mua:'Mưa rào' };
var EVENT_INFO = {
  muaca:    { name:'Mưa Cá!', desc:'Cá cắn nhanh +40%, cá hiếm +35%' },
  trangtron:{ name:'Trăng Tròn!', desc:'Cá đêm và cá hiếm +60%' }
};
function envRareBonus(env) {
  var b = 0;
  if (env.weather === 'mua') b += 0.15;
  if (env.weather === 'may') b += 0.06;
  if (env.night) b += 0.10;
  if (env.event === 'muaca') b += 0.35;
  if (env.event === 'trangtron') b += 0.60;
  return b;
}

/* ---------- Chỉ số đồ nghề ---------- */
function rodOf(s) { return RODS.filter(function(r){return r.id===s.rod;})[0] || RODS[0]; }
function baitOf(s) { return BAITS.filter(function(b){return b.id===s.bait;})[0] || BAITS[0]; }
function gear(s) {
  var rod = rodOf(s), bait = baitOf(s);
  return {
    power: rod.power * (1 + s.upgrades.hook * 0.08),
    safe: rod.safe + s.upgrades.line * 4,
    rare: rod.rare + bait.rare + s.upgrades.charm * 0.06 + s.cat.bond * 0.001,
    bite: bait.bite,
    sellBonus: s.cat.bond >= 60 ? 0.10 : (s.cat.bond >= 30 ? 0.05 : 0)
  };
}
function biteDelay(s, env, rng, castQuality) {
  var g = gear(s);
  var base = 2.2 + rng() * 3.0;                       // 2.2–5.2 giây
  var mul = 1 - g.bite * 0.6;
  if (env.weather === 'mua') mul *= 0.85;
  if (env.event === 'muaca') mul *= 0.6;
  if (castQuality) mul *= 1 - castQuality * 0.2;      // quăng trúng vùng vàng
  return Math.max(0.9, base * mul);
}

/* ---------- Tung cá ---------- */
function makeFish(sp, rng, opts) {
  opts = opts || {};
  var loc = LOCATIONS[sp.loc], rar = RARITIES[sp.rarity];
  var sizeMul = 0.72 + Math.pow(rng(), 1.6) * 0.85;   // thỉnh thoảng con thật to
  if (opts.small) sizeMul = 0.45 + rng() * 0.2;
  var size = Math.round(sp.baseSize * sizeMul * 10) / 10;
  var kg = Math.round(Math.pow(size / 30, 3) * 0.45 * 100) / 100;
  var variant = opts.variant || '';
  var price = 14 * loc.priceMul * rar.priceMul * (0.7 + sizeMul * 0.55);
  if (variant === 'vang') price *= 6;
  if (variant === 'cauvong') price *= 18;
  return { sp: sp.id, size: size, kg: Math.max(0.02, kg), variant: variant,
           price: Math.max(4, Math.round(price)),
           exp: Math.round(rar.exp * (1 + sp.loc * 0.35) * (variant ? 2.2 : 1)),
           growth: 0, name: '' };
}
function rollSpecies(s, locIndex, env, rng, castQuality) {
  var bonus = gear(s).rare + envRareBonus(env) + (castQuality || 0) * 0.25;
  var pool = SPECIES.filter(function(sp){ return sp.loc === locIndex; });
  var weights = pool.map(function (sp) {
    var w = RARITIES[sp.rarity].weight / pool.filter(function(p){return p.rarity===sp.rarity;}).length;
    if (sp.rarity >= 2) w *= 1 + bonus * (sp.rarity - 0.6);
    else if (sp.rarity === 1) w *= 1 + bonus * 0.5;
    if (sp.night) w *= env.night ? (env.event === 'trangtron' ? 3.2 : 2.0) : 0.45;
    return w;
  });
  var total = weights.reduce(function(a,b){return a+b;}, 0), r = rng() * total;
  for (var i = 0; i < pool.length; i++) { r -= weights[i]; if (r <= 0) return pool[i]; }
  return pool[0];
}
function rollCatch(s, locIndex, env, rng, castQuality) {
  var r = rng();
  if (r < 0.035) return { type:'treasure',
    coins: Math.round((60 + rng() * 160) * LOCATIONS[locIndex].priceMul), exp: 20 };
  if (r < 0.075) return { type:'trash', name: TRASH[Math.floor(rng() * TRASH.length)],
    coins: 3 + Math.floor(rng() * 8), exp: 4 };
  var sp = rollSpecies(s, locIndex, env, rng, castQuality);
  var v = rng(), variant = '';
  var vBonus = 1 + gear(s).rare + envRareBonus(env);
  if (v < 0.004 * vBonus) variant = 'cauvong';
  else if (v < 0.022 * vBonus) variant = 'vang';
  return { type:'fish', fish: makeFish(sp, rng, { variant: variant }) };
}

/* ---------- Minigame kéo cá ----------
   Giữ = kéo (lực căng tăng, tiến độ tăng khi trong vùng an toàn),
   nhả = xả dây (lực căng giảm). Cá giãy theo đợt đẩy lực căng lên.
   Căng quá 100 một lúc -> đứt dây; lỏng quá lâu -> cá thoát. */
function createFight(s, fish, rng) {
  var sp = SPECIES_BY_ID[fish.sp], g = gear(s);
  var strength = RARITIES[sp.rarity].strength * (fish.variant ? 1.2 : 1) *
                 (0.85 + fish.size / Math.max(10, sp.baseSize) * 0.2);
  return { fish: fish, progress: 6, tension: 32, time: 0, loose: 0, over: 0,
           safeLo: Math.max(8, 30 - g.safe * 0.5), safeHi: Math.min(94, 72 + g.safe * 0.7),
           strength: strength, power: g.power, phase: (rng ? rng() : Math.random()) * 10,
           struggling: false, done: null };
}
function stepFight(f, dt, holding) {
  if (f.done) return f;
  f.time += dt;
  var wave = Math.sin(f.time * 1.7 + f.phase) + Math.sin(f.time * 4.3 + f.phase * 2) * 0.55;
  f.struggling = wave > 0.55;
  if (holding) f.tension += (30 + (f.struggling ? 26 * f.strength : 4)) * dt;
  else f.tension -= (f.struggling ? 6 : 34) * dt;
  if (f.struggling && !holding) f.tension += 10 * f.strength * dt;
  f.tension = clamp(f.tension, 0, 112);
  var inSafe = f.tension >= f.safeLo && f.tension <= f.safeHi;
  if (holding && inSafe) f.progress += (13.5 * f.power / Math.pow(f.strength, 0.72)) * dt;
  else if (holding && f.tension > f.safeHi) f.progress += 3.2 * f.power * dt;
  else if (!holding) f.progress -= (f.struggling ? 2.4 * f.strength : 0.5) * dt;
  f.progress = clamp(f.progress, 0, 100);
  f.over = f.tension >= 100 ? f.over + dt : Math.max(0, f.over - dt * 2);
  f.loose = f.tension < 12 ? f.loose + dt : Math.max(0, f.loose - dt * 2);
  if (f.progress >= 100) f.done = 'caught';
  else if (f.over > 0.55) f.done = 'snapped';
  else if (f.loose > 2.6 || f.time > 75) f.done = 'escaped';
  return f;
}

/* ---------- Tiến trình ---------- */
function addExp(s, n) {
  s.exp += n; var ups = 0;
  while (s.exp >= expNeed(s.level)) { s.exp -= expNeed(s.level); s.level++; ups++; }
  return ups;
}
function addCoins(s, n) {
  s.coins += n;
  if (n > 0) { s.stats.coinsEarned += n; bump(s, 'coins', n); }
}
function bump(s, metric, n) { s.daily[metric] = (s.daily[metric] || 0) + (n || 1); }
function locUnlocked(s, i) { return s.level >= LOCATIONS[i].level; }
function titleOf(s) {
  var t = TITLES[0].name;
  TITLES.forEach(function(x){ if (s.level >= x.level) t = x.name; });
  return t;
}
function recordCatch(s, fish) {
  var sp = SPECIES_BY_ID[fish.sp];
  var c = s.collection[fish.sp] || (s.collection[fish.sp] = { n:0, best:0 });
  var isNew = c.n === 0;
  c.n++; if (fish.size > c.best) c.best = fish.size;
  s.stats.caught++; bump(s, 'catch');
  if (sp.rarity >= 2) { s.stats.rare++; bump(s, 'rare'); }
  if (sp.rarity === 4) s.stats.legendary++;
  if (fish.variant === 'vang') s.stats.golden++;
  if (fish.variant === 'cauvong') s.stats.rainbow++;
  if (fish.size > s.stats.biggest) { s.stats.biggest = fish.size; s.stats.biggestName = sp.name; }
  if (sp.rarity > s.stats.bestRarity) { s.stats.bestRarity = sp.rarity; s.stats.bestName = sp.name; }
  return isNew;
}
function fishValue(f) { return Math.round(f.price * (1 + (f.growth || 0))); }
function sellPrice(s, f) { return Math.round(fishValue(f) * (1 + gear(s).sellBonus)); }

/* ---------- Giỏ cá ---------- */
function basketFull(s) { return s.basket.length >= basketCap(s.upgrades.basket); }
function addToBasket(s, fish) { if (basketFull(s)) return false; s.basket.push(fish); return true; }
function sellBasketAt(s, i) {
  if (!s.basket[i]) return 0;
  var p = sellPrice(s, s.basket[i]); s.basket.splice(i, 1);
  addCoins(s, p); s.stats.sold++; bump(s, 'sell'); return p;
}
function sellAll(s) {
  var total = 0, n = s.basket.length;
  s.basket.forEach(function(f){ total += sellPrice(s, f); });
  s.basket = []; if (n) { addCoins(s, total); s.stats.sold += n; bump(s, 'sell', n); }
  return { coins: total, n: n };
}
function releaseAt(s, i) {
  if (!s.basket[i]) return false;
  s.basket.splice(i, 1); addExp(s, 3); return true;   // thả cá được chút EXP tử tế
}
function toTank(s, i) {
  var f = s.basket[i];
  if (!f || s.tank.fish.length >= tankCap(s.tank.level)) return false;
  s.basket.splice(i, 1); s.tank.fish.push(f); return true;
}

/* ---------- Cửa hàng ---------- */
function buyRod(s, id) {
  var r = RODS.filter(function(x){return x.id===id;})[0];
  if (!r || s.rods.indexOf(id) >= 0 || s.coins < r.price) return false;
  s.coins -= r.price; s.rods.push(id); s.rod = id; return true;
}
function buyBait(s, id) {
  var b = BAITS.filter(function(x){return x.id===id;})[0];
  if (!b || !b.pack || s.coins < b.price) return false;
  s.coins -= b.price; s.baits[id] = (s.baits[id] || 0) + b.pack; s.bait = id; return true;
}
function useBait(s) {
  var b = baitOf(s);
  if (!b.pack) return;
  s.baits[b.id] = Math.max(0, (s.baits[b.id] || 0) - 1);
  if (!s.baits[b.id]) s.bait = 'giun';
}
function buyUpgrade(s, key) {
  var u = UPGRADES[key], l = s.upgrades[key];
  if (!u || l >= u.max || s.coins < u.prices[l]) return false;
  s.coins -= u.prices[l]; s.upgrades[key]++; return true;
}
function buyCorner(s, id) {
  var c = CORNER.filter(function(x){return x.id===id;})[0];
  if (!c || s.corner.indexOf(id) >= 0 || s.coins < c.price || s.level < c.level) return false;
  s.coins -= c.price; s.corner.push(id); return true;
}

/* ---------- Bể cá ---------- */
function tankHappy(s) {
  return Math.round(clamp(s.tank.food * 0.38 + s.tank.clean * 0.38 +
    Math.min(24, s.tank.decor.length * 4), 0, 100));
}
function feedTank(s) {
  if (s.coins < 20 || s.tank.food > 92) return false;
  s.coins -= 20; s.tank.food = clamp(s.tank.food + 55, 0, 100); bump(s, 'feed'); return true;
}
function cleanTank(s) {
  if (s.tank.clean > 94) return false;
  s.tank.clean = 100; return true;
}
function tankIncomePerHour(s) {
  var sum = 0; s.tank.fish.forEach(function(f){ sum += fishValue(f); });
  return sum * 0.05 * (0.5 + tankHappy(s) / 100);
}
function collectTank(s) {
  var n = Math.floor(s.tank.pending);
  if (n <= 0) return 0;
  s.tank.pending -= n; addCoins(s, n); bump(s, 'tank'); return n;
}
function upgradeTank(s) {
  var l = s.tank.level;
  if (l >= TANK_PRICES.length || s.coins < TANK_PRICES[l]) return false;
  s.coins -= TANK_PRICES[l]; s.tank.level++; return true;
}
function buyDecor(s, id) {
  var d = TANK_DECOR.filter(function(x){return x.id===id;})[0];
  if (!d || s.tank.decor.indexOf(id) >= 0 || s.coins < d.price) return false;
  s.coins -= d.price; s.tank.decor.push(id); return true;
}
function buyOrSetBg(s, id) {
  var b = TANK_BGS.filter(function(x){return x.id===id;})[0];
  if (!b) return false;
  if (s.tank.bgs.indexOf(id) < 0) {
    if (s.coins < b.price) return false;
    s.coins -= b.price; s.tank.bgs.push(id);
  }
  s.tank.bg = id; return true;
}
function renameFish(s, i, rng) {
  var f = s.tank.fish[i]; if (!f) return '';
  var name = FISH_NAMES[Math.floor((rng || Math.random)() * FISH_NAMES.length)];
  f.name = name; return name;
}
function breedPair(s) {
  var seen = {};
  for (var i = 0; i < s.tank.fish.length; i++) {
    var id = s.tank.fish[i].sp;
    if (seen[id] !== undefined) return id;
    seen[id] = i;
  }
  return null;
}
function breed(s, now, rng) {
  rng = rng || Math.random;
  if (now < s.tank.breedReady) return { ok:false, why:'Cá đang nghỉ, chờ thêm nhé' };
  if (s.tank.fish.length >= tankCap(s.tank.level)) return { ok:false, why:'Bể đầy rồi' };
  var spId = breedPair(s);
  if (!spId) return { ok:false, why:'Cần 2 cá cùng loài trong bể' };
  if (tankHappy(s) < 60 || s.tank.clean < 55)
    return { ok:false, why:'Cá cần vui ≥60 và bể sạch ≥55' };
  var baby = makeFish(SPECIES_BY_ID[spId], rng, { small: true });
  baby.name = 'Bé Con';
  s.tank.fish.push(baby); s.tank.breedReady = now + 4 * 3600 * 1000; s.stats.bred++;
  return { ok:true, fish: baby };
}
function sellTankAt(s, i) {
  if (!s.tank.fish[i]) return 0;
  var p = sellPrice(s, s.tank.fish[i]); s.tank.fish.splice(i, 1);
  addCoins(s, p); s.stats.sold++; bump(s, 'sell'); return p;
}

/* ---------- Lưới bị động + thời gian trôi (trần 8 giờ) ---------- */
function netsOwned(s) { return 1 + s.upgrades.net; }
function netsPlaced(s) { return Object.keys(s.nets).length; }
function placeNet(s, locIndex, now) {
  if (!locUnlocked(s, locIndex) || s.nets[locIndex] || netsPlaced(s) >= netsOwned(s)) return false;
  s.nets[locIndex] = { since: now, fish: [] }; return true;
}
function removeNet(s, locIndex) { delete s.nets[locIndex]; }
var NET_MS = 12 * 60 * 1000, NET_CAP = 8;
function tick(s, now, rng) {
  rng = rng || Math.random;
  var gap = Math.max(0, now - s.lastTick);
  var capped = Math.min(gap, 8 * 3600 * 1000);
  var hours = capped / 3600000;
  var report = { gapMs: gap, coins: 0, netFish: 0, grew: 0 };
  if (hours > 0) {
    var inc = tankIncomePerHour(s) * hours;
    s.tank.pending += inc; report.coins = Math.floor(inc);
    if (s.tank.food > 25 && s.tank.fish.length) {
      s.tank.fish.forEach(function (f) {
        var before = f.growth || 0;
        f.growth = Math.min(1.5, before + hours * 0.02 * (0.5 + tankHappy(s) / 100));
        if (f.growth > before) report.grew++;
      });
    }
    s.tank.food = clamp(s.tank.food - hours * 4.5, 0, 100);
    s.tank.clean = clamp(s.tank.clean - hours * (2 + s.tank.fish.length * 0.35), 0, 100);
    Object.keys(s.nets).forEach(function (k) {
      var net = s.nets[k];
      var n = Math.floor(Math.min(now - net.since, 8 * 3600 * 1000) / NET_MS);
      if (n > 0) {
        net.since += n * NET_MS;
        if (now - net.since > 8 * 3600 * 1000) net.since = now;
        for (var i = 0; i < n && net.fish.length < NET_CAP; i++) {
          var env = envAt(now);
          var sp = rollSpecies(s, +k, env, rng, 0);
          net.fish.push(makeFish(sp, rng, {})); report.netFish++;
        }
      }
    });
  }
  s.lastTick = now;
  return report;
}
function collectNet(s, locIndex) {
  var net = s.nets[locIndex]; if (!net) return { n:0, left:0, coins:0 };
  var n = 0, coins = 0;
  while (net.fish.length) {
    var f = net.fish[0];
    recordCatch(s, f); s.stats.netFish++;
    if (addToBasket(s, f)) n++;
    else { coins += sellPrice(s, f); }        // giỏ đầy thì tự bán, không mất cá
    net.fish.shift();
  }
  if (coins) addCoins(s, coins);
  return { n: n, coins: coins, left: 0 };
}

/* ---------- Mèo ---------- */
function petCat(s, now) {
  bump(s, 'pet');
  var gained = 0;
  if (now - s.cat.lastPet > 15000 && s.cat.bond < 100) { s.cat.bond++; gained = 1; s.cat.lastPet = now; }
  return gained;
}

/* ---------- Nhiệm vụ ngày / thành tựu ---------- */
function dateKey(now) {
  var d = new Date(now);
  return d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate();
}
function ensureQuests(s, now) {
  var key = dateKey(now);
  if (s.quests.date === key && s.quests.ids.length) return false;
  var seed = 0; for (var i = 0; i < key.length; i++) seed = seed * 31 + key.charCodeAt(i);
  var pool = QUEST_POOL.slice();
  var ids = [];
  while (ids.length < 5 && pool.length) {
    var idx = Math.floor(hash(seed + ids.length * 13.7) * pool.length) % pool.length;
    ids.push(pool.splice(idx, 1)[0].id);
  }
  s.quests = { date: key, ids: ids, claimed: [] };
  s.daily = {};
  return true;
}
function questList(s) {
  return s.quests.ids.map(function (id) {
    var q = QUEST_POOL.filter(function(x){return x.id===id;})[0];
    return { q: q, progress: Math.min(q.target, s.daily[q.metric] || 0),
             done: (s.daily[q.metric] || 0) >= q.target,
             claimed: s.quests.claimed.indexOf(id) >= 0 };
  });
}
function claimQuest(s, id) {
  var item = questList(s).filter(function(x){return x.q.id===id;})[0];
  if (!item || !item.done || item.claimed) return false;
  s.quests.claimed.push(id); addCoins(s, item.q.coins); addExp(s, item.q.exp); return true;
}
function achValue(s, key) {
  if (key === 'species') return Object.keys(s.collection).filter(function(k){return s.collection[k].n>0;}).length;
  if (key === 'level') return s.level;
  if (key === 'tankFish') return s.tank.fish.length;
  if (key === 'bond') return s.cat.bond;
  return s.stats[key] || 0;
}
function claimAch(s, id) {
  var a = ACHIEVEMENTS.filter(function(x){return x.id===id;})[0];
  if (!a || s.claimedAch.indexOf(id) >= 0 || achValue(s, a.key) < a.target) return false;
  s.claimedAch.push(id); addCoins(s, a.coins); return true;
}

/* ---------- Lưu / tải ---------- */
function serialize(s) { return JSON.stringify(s); }
function deserialize(text, now) {
  var base = newState(now);
  if (!text) return base;
  var data;
  try { data = JSON.parse(text); } catch (e) { return base; }
  if (!data || typeof data !== 'object') return base;
  Object.keys(base).forEach(function (k) {
    if (data[k] === undefined) return;
    if (base[k] && typeof base[k] === 'object' && !Array.isArray(base[k]) &&
        data[k] && typeof data[k] === 'object')
      base[k] = Object.assign(base[k], data[k]);
    else base[k] = data[k];
  });
  base.stats = Object.assign(newState(now).stats, base.stats || {});
  base.tank = Object.assign(newState(now).tank, base.tank || {});
  base.upgrades = Object.assign(newState(now).upgrades, base.upgrades || {});
  base.settings = Object.assign(newState(now).settings, base.settings || {});
  if (!LOCATIONS[base.loc]) base.loc = 0;
  return base;
}

return {
  RARITIES:RARITIES, LOCATIONS:LOCATIONS, SPECIES:SPECIES, SPECIES_BY_ID:SPECIES_BY_ID,
  RODS:RODS, BAITS:BAITS, UPGRADES:UPGRADES, TANK_DECOR:TANK_DECOR, TANK_BGS:TANK_BGS,
  TANK_PRICES:TANK_PRICES, CORNER:CORNER, QUEST_POOL:QUEST_POOL, ACHIEVEMENTS:ACHIEVEMENTS,
  TITLES:TITLES, WEATHER_NAME:WEATHER_NAME, EVENT_INFO:EVENT_INFO, NET_CAP:NET_CAP, NET_MS:NET_MS,
  clamp:clamp, hash:hash, expNeed:expNeed, newState:newState, envAt:envAt, envRareBonus:envRareBonus,
  rodOf:rodOf, baitOf:baitOf, gear:gear, biteDelay:biteDelay, makeFish:makeFish,
  rollSpecies:rollSpecies, rollCatch:rollCatch, createFight:createFight, stepFight:stepFight,
  addExp:addExp, addCoins:addCoins, bump:bump, locUnlocked:locUnlocked, titleOf:titleOf,
  recordCatch:recordCatch, fishValue:fishValue, sellPrice:sellPrice,
  basketCap:basketCap, tankCap:tankCap, basketFull:basketFull, addToBasket:addToBasket,
  sellBasketAt:sellBasketAt, sellAll:sellAll, releaseAt:releaseAt, toTank:toTank,
  buyRod:buyRod, buyBait:buyBait, useBait:useBait, buyUpgrade:buyUpgrade, buyCorner:buyCorner,
  tankHappy:tankHappy, feedTank:feedTank, cleanTank:cleanTank, tankIncomePerHour:tankIncomePerHour,
  collectTank:collectTank, upgradeTank:upgradeTank, buyDecor:buyDecor, buyOrSetBg:buyOrSetBg,
  renameFish:renameFish, breedPair:breedPair, breed:breed, sellTankAt:sellTankAt,
  netsOwned:netsOwned, netsPlaced:netsPlaced, placeNet:placeNet, removeNet:removeNet,
  tick:tick, collectNet:collectNet, petCat:petCat, ensureQuests:ensureQuests,
  questList:questList, claimQuest:claimQuest, achValue:achValue, claimAch:claimAch,
  serialize:serialize, deserialize:deserialize
};
});
