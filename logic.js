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
      ['Cá Ngân Hà','#1c2447','#8fd0ff',58],['Nữ Hoàng Trăng','#f2ecff','#c9a8ff',96]] },
  /* v16: nơi thứ bảy mở ở cấp 28. priceMul 26 (x1,625 Hồ Trăng, nối tiếp
     nhịp x1,64-1,80 của sáu nơi đầu): mô phỏng cùng cần/mồi cuối v15 cho
     khoảng 4,4 nghìn xu/lượt ở vùng giữa so với 2,8 nghìn ở Hồ Trăng,
     đủ lý do xuống hang mà đồ Hồ Trăng vẫn câu tốt ngay từ ngày đầu.
     Hang tối quanh năm nên không loài nào là "cá đêm" (xem SPECIES). */
  { id:'hang', name:'Hang Nước Ngầm', level:28, priceMul:26,
    desc:'Hang sâu dưới núi, mạch nước lạnh và tinh thể phát sáng.',
    sky:['#12252f','#1d3a44'], far:'#1c3038', near:'#12242b', water:['#175d68','#0a2f3c'],
    sand:'#3d4a4a', accent:'#59e6d2', kind:'cave',
    fish:[
      ['Cá Mù Bạc','#c8d2d4','#f2f7f5',14],['Cá Đốm Lam','#315d75','#59c7e6',12],
      ['Cá Chạch Hang','#5a5148','#a99a86',22],['Cá Vây Ngọc','#2d7d76','#8ff0dc',18],
      ['Cá Trắng Mạch Ngầm','#e4ecea','#a9d8d2',26],['Cá Đèn Xanh','#173f4d','#4de8c2',16],
      ['Cá Râu Thủy Tinh','#8fb8c4','#e6fbff',34],['Cá Nấm Hồng','#6e4a63','#ff9ec7',20],
      ['Cá Tinh Thể Tím','#4a3a75','#b89cff',30],['Cá Bóng Hang','#18222e','#4a6a7d',42],
      ['Cá Ngọc Mạch','#14665e','#6ff2d8',58],['Nữ Hoàng Hang Sâu','#e8f4f2','#59e6d2',92]] }
];

var SPECIES = [], SPECIES_BY_ID = {};
LOCATIONS.forEach(function (loc, li) {
  loc.fish.forEach(function (f, i) {
    var sp = { id: loc.id + i, loc: li, index: i, name: f[0], body: f[1], fin: f[2],
      baseSize: f[3], rarity: RARITY_BY_INDEX[i],
      /* v16: trong hang không có ngày/đêm — cá hang không mang cờ cá đêm,
         nên không loài nào bị giảm trọng số ban ngày, lưới/đơn cá đêm
         không nhắm vào hang và bộ cá đêm cũ giữ nguyên. */
      night: loc.kind !== 'cave' && (i === 9 || i === 10 || loc.kind === 'moon') };
    SPECIES.push(sp); SPECIES_BY_ID[sp.id] = sp;
  });
});

/* Giá đợt 5: mô phỏng 12 tuần cho thấy đồ đầu game vừa sức nhưng đồ cuối
   chỉ đáng khoảng một buổi câu (Cần Ánh Trăng 70.000 xu trong khi cá Hồ
   Trăng đồ cuối kỳ vọng ~3.000 xu/con), cả cửa hàng 424.650 xu xong ở
   ngày 2-12 tùy hồ sơ. Giữ nguyên giá khởi đầu, chỉ nâng bậc giữa-cuối;
   tổng mua một lần 902.850 xu. Save đã mua món nào giữ món đó. */
var RODS = [
  { id:'tre',   name:'Cần Tre Làng',      price:0,     power:1.0,  safe:0,  rare:0,    color:'#a97c50', desc:'Cần tre ông cho, nhẹ mà bền.' },
  { id:'go',    name:'Cần Gỗ Sồi',        price:150,   power:1.18, safe:3,  rare:0.03, color:'#8a5a35', desc:'Chắc tay hơn, kéo cá nhanh hơn.' },
  { id:'soi',   name:'Cần Sợi Thủy Tinh', price:600,   power:1.38, safe:6,  rare:0.07, color:'#3fa9f5', desc:'Dẻo, khó gãy, vùng an toàn rộng.' },
  { id:'carbon',name:'Cần Carbon',        price:2500,  power:1.62, safe:9,  rare:0.12, color:'#39424f', desc:'Nhẹ tênh, cá to cũng không ngán.' },
  { id:'sen',   name:'Cần Hoa Sen',       price:9000,  power:1.9,  safe:12, rare:0.18, color:'#ff7fa5', desc:'Khắc hoa sen, cá đẹp tự tìm đến.' },
  { id:'song',  name:'Cần Sóng Biển',     price:26000, power:2.25, safe:15, rare:0.26, color:'#1fa8c9', desc:'Sinh ra cho cá biển khổng lồ.' },
  { id:'vang',  name:'Cần Mạ Vàng',       price:75000, power:2.7,  safe:18, rare:0.36, color:'#f2b52e', desc:'Lấp lánh dưới nắng, cá hiếm mê.' },
  { id:'trang', name:'Cần Ánh Trăng',     price:200000, power:3.3,  safe:22, rare:0.52, color:'#c9b8ff', desc:'Truyền thuyết của các cần thủ.' },
  /* v16: +18% lực, vùng an toàn +4, cá hiếm +0,16 so với Cần Ánh Trăng.
     600.000 xu là khoảng 140 lượt câu vùng giữa ở hang bằng đồ v15
     (chưa tính đơn/chợ/bể) — một đích thật, không phải bức tường cày;
     không khóa cấp, đúng lệ mọi cần trước. */
  { id:'mach',  name:'Cần Mạch Tinh Thể', price:600000, power:3.9,  safe:26, rare:0.68, color:'#45d6c2', desc:'Lõi tinh thể mạch ngầm, sáng lạnh trong hang sâu.' }
];
var BAITS = [
  { id:'giun',  name:'Giun Đất',       price:0,    pack:0,  bite:0,    rare:0,    desc:'Miễn phí, dùng mãi không hết.' },
  { id:'com',   name:'Cơm Nguội',      price:30,   pack:20, bite:0.15, rare:0.04, desc:'Cá ao khoái, cắn nhanh hơn.' },
  { id:'tom',   name:'Tôm Nhỏ',        price:120,  pack:20, bite:0.25, rare:0.10, desc:'Mùi thơm, dụ cá khá.' },
  { id:'sau',   name:'Sâu Béo',        price:600,  pack:20, bite:0.35, rare:0.18, desc:'Béo ngậy, cá hiếm khó cưỡng.' },
  { id:'gia',   name:'Mồi Giả Lấp Lánh',price:1800, pack:20, bite:0.45, rare:0.30, desc:'Nhấp nháy như cá mồi thật.' },
  { id:'sao',   name:'Mồi Bụi Sao',    price:6000, pack:20, bite:0.55, rare:0.50, desc:'Phát sáng trong đêm, cực phẩm.' },
  /* v16: 500 xu/lượt (Mồi Bụi Sao 300). Phần cá hiếm cộng thêm đo ra
     xấp xỉ phần chênh giá ở hang, nên đây là mồi cho sổ cá/thủy quái
     chứ không phải mồi bắt buộc để kiếm xu; Bụi Sao vẫn là lựa chọn tốt. */
  { id:'dom',   name:'Mồi Đóm Hang',   price:10000, pack:20, bite:0.63, rare:0.64, desc:'Đóm sáng xanh của hang sâu, cá mạch ngầm khó cưỡng.' }
];
/* Nâng cấp theo cấp: giỏ, dây, lưỡi, bùa may, lưới */
var UPGRADES = {
  basket: { name:'Giỏ Cá', icon:'upgrade-basket', max:6, prices:[200,600,1500,6000,18000,50000],
    desc:function(l){ return 'Sức chứa ' + basketCap(l) + ' → ' + basketCap(l+1) + ' con'; } },
  line:   { name:'Dây Câu', icon:'upgrade-line', max:5, prices:[250,800,2200,9000,30000],
    desc:function(){ return 'Vùng lực căng an toàn +4 mỗi cấp, khó đứt dây'; } },
  hook:   { name:'Lưỡi Câu', icon:'upgrade-hook', max:5, prices:[250,800,2200,9000,30000],
    desc:function(){ return 'Lực kéo +8% mỗi cấp'; } },
  charm:  { name:'Bùa May Mắn', icon:'upgrade-charm', max:5, prices:[500,1500,4000,18000,60000],
    desc:function(){ return 'Tỉ lệ cá hiếm +6% mỗi cấp'; } },
  /* v16: cấp lưới thứ sáu cho tấm lưới thứ bảy (bảy nơi, mỗi nơi một
     cái như trước). 160.000 xu, dưới một buổi câu ở hang. */
  net:    { name:'Lưới Bị Động', icon:'upgrade-net', max:6, prices:[400,1200,3500,14000,45000,160000],
    desc:function(l){ return 'Có ' + (l+1) + ' → ' + (l+2) + ' lưới, đặt mỗi nơi 1 cái'; } }
};
function basketCap(l) { return 12 + l * 8; }
function tankCap(l) { return 6 + l * 4; }
var TANK_PRICES = [800, 2500, 7000, 30000, 90000];

/* Decor bể đợt 6 v8: 8 món cũ giữ nguyên giá, điểm triển lãm 5/món và
   không giới hạn riêng; 6 món lớn có art thật đợt 2+5 là chỗ tiêu xu
   cuối game (RESEARCH-V8.md mục 15.8), xếp thành hai bộ chủ đề 3 món.
   Bể 676x452 chỉ bày tối đa 3 món lớn cùng lúc — đúng một bộ làng hoặc
   biển, hoặc tự trộn — mọi món đều bật/tắt được. Giá món mới tổng
   710.000 xu: đáng nhiều buổi ở sông/biển, không phải tiền lẻ cuối game,
   nhưng điểm triển lãm của cả một bộ (kể cả bonus bộ) chỉ 48-50, dưới
   một cá Huyền Thoại Cầu Vồng, nên mua decor không thay được nuôi cá. */
var TANK_DECOR = [
  { id:'rong', name:'Rong Xanh', price:150, level:1, score:5, art:'items/decor-rong',
    desc:'Rong xanh cho cá nấp bóng.' },
  { id:'da', name:'Đá Cuội', price:250, level:1, score:5, art:'items/decor-da',
    desc:'Đá cuội tròn dưới đáy cát.' },
  { id:'sanh', name:'San Hô Hồng', price:700, level:1, score:5, art:'items/decor-sanh',
    desc:'San hô hồng rực một góc bể.' },
  { id:'ruong', name:'Rương Kho Báu', price:3000, level:1, score:5, art:'items/decor-ruong',
    desc:'Rương cũ dưới đáy nước.' },
  { id:'sui', name:'Máy Sủi Bọt', price:5000, level:1, score:5, art:'items/decor-sui',
    desc:'Bọt khí nổi đều cả ngày.' },
  { id:'lau', name:'Lâu Đài Nhỏ', price:12000, level:1, score:5, art:'items/decor-lau',
    desc:'Lâu đài nhỏ giữa bể.' },
  { id:'sen', name:'Hoa Sen Nổi', price:900, level:1, score:5, art:'items/decor-sen',
    desc:'Hoa sen nổi trên mặt nước.' },
  { id:'den', name:'Đèn Sao Biển', price:25000, level:1, score:5, art:'items/decor-den',
    desc:'Đèn sao biển sáng ấm.' },
  { id:'conglang', name:'Cổng Làng', price:45000, level:10, score:10, large:true,
    theme:'lang', art:'v8/props/tank-village-gate',
    desc:'Cổng làng mái ngói, hai đèn hai bên.' },
  { id:'guong', name:'Guồng Nước Tre', price:85000, level:12, score:12, large:true,
    theme:'lang', art:'v8/props/tank-waterwheel',
    desc:'Guồng nước tre quay chậm bên bờ.' },
  { id:'nhasan', name:'Nhà Sàn Ven Sông', price:150000, level:15, score:14, large:true,
    theme:'lang', art:'v8/props/tank-stilt-house',
    desc:'Nhà sàn mái ngói, cửa tròn sáng đèn.' },
  { id:'thung', name:'Thuyền Thúng', price:60000, level:12, score:10, large:true,
    theme:'bien', art:'v8/props/tank-basket-boat',
    desc:'Thuyền thúng với chèo và lưới.' },
  { id:'neo', name:'Mỏ Neo Cũ', price:110000, level:15, score:12, large:true,
    theme:'bien', art:'v8/props/tank-anchor',
    desc:'Mỏ neo thừng quấn, san hô bám quanh.' },
  { id:'haidang', name:'Hải Đăng San Hô', price:260000, level:18, score:16, large:true,
    theme:'bien', art:'v8/props/tank-lighthouse',
    desc:'Hải đăng sọc san hô, đèn sáng trên cao.' },
  /* v16: bộ lớn thứ ba, đúng ba món cho trần ba món lớn đang bày.
     Tổng 1.140.000 xu mở dần cấp 28/31/34; điểm cả bộ kể cả bonus là
     54, nhỉnh hơn bộ biển (50) chứ không thay được nuôi cá quý. */
  { id:'tinh-the-mach', name:'Tinh Thể Mạch', price:220000, level:28, score:12, large:true,
    theme:'hang', art:'v16/tank/tinh-the-mach',
    desc:'Cụm tinh thể xanh ngọc của mạch nước ngầm.' },
  { id:'nam-den', name:'Nấm Đèn Hang', price:360000, level:31, score:14, large:true,
    theme:'hang', art:'v16/tank/nam-den',
    desc:'Chùm nấm hang phát sáng dịu dưới đáy bể.' },
  { id:'thach-nhu', name:'Thạch Nhũ Phát Sáng', price:560000, level:34, score:16, large:true,
    theme:'hang', art:'v16/tank/thach-nhu',
    desc:'Thạch nhũ cổ, đầu nhọn sáng như giọt nước mạch.' }
];
var DECOR_LARGE_MAX = 3;
var DECOR_THEMES = {
  lang: { name: 'Làng Quê', ids: ['conglang', 'guong', 'nhasan'], bonus: 12 },
  bien: { name: 'Bờ Biển', ids: ['thung', 'neo', 'haidang'], bonus: 12 },
  hang: { name: 'Hang Nước Ngầm', ids: ['tinh-the-mach', 'nam-den', 'thach-nhu'], bonus: 12 }
};
/* Năm nền đầu giữ nguyên id/giá của save cũ. Ba nền đợt 11 là tranh
   vẽ riêng 676x452, giá nối tiếp Kẹo Hồng nhưng vẫn dưới decor lớn
   đắt nhất; mỗi nền đã mua tự cộng 3 điểm triển lãm như nền cũ.
   Màu top/bot/sand lấy mẫu từ tranh, chỉ dùng lúc ảnh chưa tải. */
var TANK_BGS = [
  { id:'xanh', name:'Xanh Mát', price:0, top:'#3fb8d9', bot:'#0d5a80', sand:'#eed9a4' },
  { id:'sen', name:'Hồ Sen', price:600, top:'#3ec9b0', bot:'#0f665e', sand:'#e5d3a1' },
  { id:'hoang', name:'Hoàng Hôn', price:4000, top:'#f2a56b', bot:'#5a3d75', sand:'#e8c39a' },
  { id:'dem', name:'Đêm Sao', price:10000, top:'#33507d', bot:'#101c42', sand:'#8a86a8' },
  { id:'hong', name:'Kẹo Hồng', price:22000, top:'#ff9ed2', bot:'#8f4a9c', sand:'#ffe0ec' },
  { id:'lang', name:'Làng Quê', price:26000, art:'v8/tank/bg-village',
    desc:'Tre, sen và cầu làng', top:'#61a09c', bot:'#5c9891', sand:'#f0d18c' },
  { id:'ran', name:'Rạn San Hô', price:42000, art:'v8/tank/bg-reef',
    desc:'San hô hai bên rạn', top:'#43c5cf', bot:'#0e86a1', sand:'#fbe4bd' },
  { id:'trang', name:'Hồ Trăng', price:68000, art:'v8/tank/bg-moon', night:true,
    desc:'Trăng, liễu và pha lê', top:'#1a3e5b', bot:'#232056', sand:'#7473b3' },
  /* v16: nền hang 140.000 xu, nối tiếp Hồ Trăng; nền không khóa cấp
     như mọi nền cũ. Màu top/bot/sand chỉ dùng lúc ảnh chưa tải. */
  { id:'hang', name:'Hang Nước Ngầm', price:140000, art:'v16/tank/bg-hang', night:true,
    desc:'Thạch nhũ, nấm đèn và mạch tinh thể', top:'#173a44', bot:'#0a242e', sand:'#46524e' }
];
/* Góc chill: mọi món đã làm quà xu của Mochi hậu hơn +10% từ đợt 3.
   Hai món đợt 6 có thêm tác dụng riêng nhưng cố ý nhỏ và có trần:
   bếp trà chỉ ăn vào quà một lần/ngày của Mochi, đài gỗ cắn nhanh 5%
   (Thính Thơm là 35%, nơi của tuần 10%) nên không món nào thành bắt buộc. */
var CORNER = [
  { id:'ghe', name:'Ghế Gỗ Êm', price:300, level:2, art:'items/corner-ghe',
    desc:'Ghế gỗ êm bên cầu câu.', effect:'Quà xu của Mochi +10%' },
  { id:'o', name:'Ô Che Nắng', price:900, level:4, art:'items/corner-o',
    desc:'Ô che nắng cho buổi trưa.', effect:'Quà xu của Mochi +10%' },
  { id:'den', name:'Đèn Lồng', price:1600, level:6, art:'items/corner-den',
    desc:'Đèn lồng ấm khi trời tối.', effect:'Quà xu của Mochi +10%' },
  { id:'cay', name:'Cây Hoa Anh Đào', price:8000, level:9, art:'items/corner-cay',
    desc:'Cây hoa anh đào cạnh cầu.', effect:'Quà xu của Mochi +10%' },
  { id:'tham', name:'Thảm Picnic + Giỏ Trà', price:16000, level:12, art:'items/corner-tham',
    desc:'Thảm picnic và giỏ trà.', effect:'Quà xu của Mochi +10%' },
  { id:'leu', name:'Lều Chill', price:40000, level:16, art:'items/corner-leu',
    desc:'Lều nhỏ để nghỉ giữa buổi câu.', effect:'Quà xu của Mochi +10%' },
  { id:'beptra', name:'Bếp Trà Ấm', price:75000, level:18, art:'v8/props/corner-tea-stove',
    desc:'Bếp than đất, ấm trà và hai chén.',
    effect:'Quà xu của Mochi +10%, thêm +15% nữa; nhận quà thân thiết +2' },
  { id:'daigo', name:'Đài Gỗ Cũ', price:140000, level:20, art:'v8/props/corner-radio',
    desc:'Đài gỗ cổ trên ghế tre, ăng-ten dài.',
    effect:'Quà xu của Mochi +10%; cá cắn nhanh hơn 5%' }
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
  { id:'s72', name:'Trọn Bộ 72 Loài', text:'Gặp 72 loài cá', key:'species', target:72, coins:50000 },
  { id:'l5', name:'Lên Tay', text:'Đạt cấp 5', key:'level', target:5, coins:400 },
  { id:'l15', name:'Cần Thủ Chuyên Nghiệp', text:'Đạt cấp 15', key:'level', target:15, coins:3000 },
  { id:'l25', name:'Bậc Thầy Câu Cá', text:'Đạt cấp 25', key:'level', target:25, coins:15000 },
  { id:'gold', name:'Chạm Vào Vàng', text:'Câu 1 cá Vàng', key:'golden', target:1, coins:1000 },
  { id:'rain', name:'Cầu Vồng Dưới Nước', text:'Câu 1 cá Cầu Vồng', key:'rainbow', target:1, coins:5000 },
  { id:'leg', name:'Gặp Huyền Thoại', text:'Câu 1 cá Huyền Thoại', key:'legendary', target:1, coins:6000 },
  { id:'tank5', name:'Chủ Bể Cá', text:'Nuôi 5 cá trong bể', key:'tankFish', target:5, coins:600 },
  { id:'breed', name:'Đón Cá Con', text:'Nhân giống thành công 1 lần', key:'bred', target:1, coins:1200 },
  { id:'cat', name:'Bạn Thân Của Mochi', text:'Thân thiết với mèo đạt 50', key:'bond', target:50, coins:1000 },
  { id:'rich', name:'Rủng Rỉnh', text:'Kiếm tổng 20.000 xu', key:'coinsEarned', target:20000, coins:4000 },
  /* Đợt 4 v8: thành tựu cho các hệ mới. `shells` là trường tùy chọn,
     thành tựu cũ không có thì claimAch chỉ cộng xu như trước. Ngưỡng để
     ở mức nhiều buổi chơi chứ không phải việc của một tối: mô phỏng đợt
     1-2 cho thấy 100 lượt tối ưu giao khoảng 11-13 đơn, manh mối trần
     1/ngày, triển lãm 1/tuần, quà Mochi 1/ngày. */
  { id:'o10', name:'Quen Mặt Chợ Sớm', text:'Giao 10 đơn hàng làng', key:'ordersDone', target:10, coins:800, shells:4 },
  { id:'o60', name:'Cả Làng Nhờ Cậy', text:'Giao 60 đơn hàng làng', key:'ordersDone', target:60, coins:6000, shells:10 },
  { id:'rep55', name:'Được Làng Tin Cậy', text:'Đạt 55 điểm uy tín', key:'reputation', target:55, coins:3000, shells:8 },
  { id:'set4', name:'Tủ Sưu Tầm Nhỏ', text:'Hoàn thành 4 bộ sưu tầm', key:'setsDone', target:4, coins:1500, shells:6 },
  { id:'set12', name:'Phòng Sưu Tầm', text:'Hoàn thành 12 bộ sưu tầm', key:'setsDone', target:12, coins:12000, shells:14 },
  { id:'craft15', name:'Tay Nghề Vỏ Sò', text:'Chế 15 món ở xưởng vỏ sò', key:'crafted', target:15, coins:1200, shells:5 },
  { id:'clue5', name:'Nghe Tin Bờ Nước', text:'Theo xong 5 manh mối cá quý', key:'cluesDone', target:5, coins:2000, shells:6 },
  { id:'clue25', name:'Tin Tức Nào Cũng Biết', text:'Theo xong 25 manh mối cá quý', key:'cluesDone', target:25, coins:10000, shells:12 },
  { id:'gift10', name:'Quà Của Mochi', text:'Nhận 10 món quà của Mochi', key:'catGifts', target:10, coins:1000, shells:4 },
  { id:'tank350', name:'Bể Ấn Tượng', text:'Bể cá đạt 350 điểm triển lãm', key:'bestTankScore', target:350, coins:5000, shells:8 },
  { id:'exh8', name:'Khách Quen Triển Lãm', text:'Dự triển lãm bể 8 tuần', key:'exhibitions', target:8, coins:6000, shells:10 },
  { id:'week12', name:'Nhịp Tuần Lễ', text:'Xong 12 mục tiêu tuần lễ', key:'weeklyDone', target:12, coins:3000, shells:8 },
  { id:'gen3', name:'Ba Đời Cá Con', text:'Nuôi được cá con đời thứ 3', key:'maxGen', target:3, coins:2500, shells:6 },
  { id:'season3', name:'Một Mùa Trọn Vẹn', text:'Xong 3 mục tiêu mùa', key:'seasonDone', target:3, coins:3000, shells:8 },
  /* Đợt 8: Sổ Khách Quý (mục 13). Chỉ tính 8 đơn quý viết sẵn, đơn quý
     lặp lại sau đó đếm riêng nên hai mốc này không bị cày vòng. */
  { id:'guest4', name:'Khách Quý Ghé Bờ', text:'Xong 4 đơn trong Sổ Khách Quý', key:'guestsDone', target:4, coins:6000, shells:8 },
  { id:'guest8', name:'Cả Bờ Nước Là Bạn', text:'Xong đủ 8 đơn trong Sổ Khách Quý', key:'guestsDone', target:8, coins:30000, shells:16 },
  /* v16: mốc hang giữ nguyên mọi thành tựu cũ (s72 vẫn là mốc 72 loài,
     ai đã nhận không mất gì), chỉ thêm đích mới ở trên. */
  { id:'l28', name:'Xuống Hang Nước Ngầm', text:'Đạt cấp 28, mở Hang Nước Ngầm', key:'level', target:28, coins:25000, shells:10 },
  { id:'hang12', name:'Sổ Mạch Ngầm', text:'Gặp đủ 12 loài ở Hang Nước Ngầm', key:'caveSpecies', target:12, coins:40000, shells:14 },
  { id:'s84', name:'Trọn Bộ 84 Loài', text:'Gặp đủ 84 loài cá', key:'species', target:84, coins:100000, shells:20 },
  { id:'machlong', name:'Gặp Mạch Long', text:'Bắt được Mạch Long trong hang', key:'machLong', target:1, coins:50000, shells:16 },
  { id:'quai7', name:'Bảy Thủy Quái', text:'Bắt được thủy quái của cả 7 nơi', key:'monstersCaught', target:7, coins:150000, shells:25 },
  { id:'l35', name:'Huyền Thoại Mạch Nước', text:'Đạt cấp 35', key:'level', target:35, coins:70000, shells:18 }
];
var TITLES = [
  { level:1, name:'Người Mới Bên Ao' }, { level:3, name:'Cần Thủ Tập Sự' },
  { level:6, name:'Bạn Của Hồ Sen' }, { level:10, name:'Tay Câu Sông Lớn' },
  { level:15, name:'Kẻ Săn Cá Biển' }, { level:22, name:'Người Gác Hồ Trăng' },
  /* v16: 28 theo nơi mới, giữ nguyên mốc 30 cũ (save đang đeo không bị
     tụt danh hiệu), 35 là đích dài hạn mới. */
  { level:28, name:'Người Xuống Mạch Ngầm' }, { level:30, name:'Huyền Thoại Chill' },
  { level:35, name:'Huyền Thoại Mạch Nước' }
];

function clamp(v, a, b) { return v < a ? a : (v > b ? b : v); }
function hash(n) { var x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); }
/* Đường EXP đợt 5 (mô phỏng đường chơi thật 12 tuần, RESEARCH-V8.md mục
   15): đường cũ mở Hồ Trăng ở ngày 2 (tối ưu) / 3 (thường) / 10 (nhẹ) và
   tới cấp 64-154 sau 12 tuần, vì một buổi 24 phút là ~100 lượt câu chứ
   không phải vài chục. Cấp 1-5 giữ nguyên từng xu EXP để buổi đầu vẫn
   mở Suối Trong/Hồ Sen đúng nhịp cũ; từ cấp 6 hệ số tăng dần (cấp 22
   x4,06), sau nơi cuối tăng nhanh hơn nữa để cấp là dấu mốc dài hạn chứ
   không phải số chạy. Save cũ giữ nguyên cấp và EXP đang có: cần nhiều
   EXP hơn cho cấp kế, không ai bị tụt cấp hay khóa lại nơi đã mở. */
function expNeed(level) {
  var base = 50 + (level - 1) * 42 + Math.pow(level - 1, 1.7) * 6;
  var mul = level <= 5 ? 1
    : level <= 22 ? 1 + (level - 5) * 0.18
    : 4.06 + (level - 22) * 0.35;
  return Math.round(base * mul);
}

function newV8() {
  return {
    shells: 0, reputation: 0,
    orders: [], orderSeq: 0, orderDate: '', rerolls: 0,
    claimedSets: [], items: {},
    buffs: { swift: 0, rare: 0, missing: 0, treasure: 0 },
    weekly: { key: '', goals: [], claimed: [], metrics: {}, featured: -1, species: '' },
    /* Đợt 3: quà Mochi / manh mối cá quý / triển lãm bể.
       Chế độ lưới nằm ngay trong s.nets[loc].mode, lưới cũ không có
       trường này thì hiểu là 'thuong'. */
    catGiftDate: '',
    clue: null, clueSeq: 0, clueDate: '', clueRerolls: 0, clueDoneDate: '',
    exhibition: { week: '', tier: 0 },
    /* Đợt 4: sổ kỷ lục / mùa mềm / danh hiệu tự chọn. `records.seeded`
       đánh dấu đã suy kỷ lục từ save cũ một lần (xem seedRecords);
       kỷ lục theo nơi và số cá theo nơi không lưu trùng mà đọc thẳng
       sổ collection trong recordBook. */
    records: { seeded: false, longest: null, heaviest: null, priciest: null,
      ratio: null, castsByLoc: {}, maxGen: 0,
      streak: { catch: 0, bestCatch: 0, rare: 0, bestRare: 0,
        day: 0, bestDay: 0, lastDay: '' } },
    season: { key: '', id: '', goals: [], claimed: [], metrics: {} },
    title: '',
    /* Đợt 5: thử thách cá nhân mỗi ngày dựa kỷ lục thật (mục 12 dưới). */
    challenge: null,
    /* Đợt 8: Sổ Khách Quý (mục 13). `progress` giữ cá đã góp từng phần
       theo id đơn; `repeat` là đơn quý sinh sau khi xong đủ 8 đơn viết
       sẵn, lưu nguyên trong save như tuần lễ. */
    guests: { progress: {}, repeat: null, repeatSeq: 0, repeatNotBefore: 0 },
    /* Đợt 13: đời sống làng (mục 14). Lời chào/gợi ý mỗi ngày tính thẳng
       từ trạng thái thật nên không lưu (lưu là trời đổi mà chữ cũ còn
       nằm đó); chỉ trò Mochi trong ngày và thư đã tới/đã đọc là có save. */
    village: { catGame: { date: '', guesses: [], done: false, won: false },
      letters: {} },
    /* Đợt 14: bản đồ kho báu bờ nước (mục 15). `target` -1 = đang gom
       mảnh; có nơi đích thì `dig` đếm cá câu tay đúng nơi đó. */
    treasureMap: { pieces: 0, since: 0, target: -1, dig: 0, opened: 0,
      keepsakes: [] },
    /* Đợt 15: đúng một loài còn thiếu người chơi tự ghim trong Sổ Cá.
       Chỉ là dấu nhớ dài hạn: không đổi tỉ lệ câu, không thưởng thêm. */
    pinnedSpecies: '',
    /* Đợt 16: loài của cặp người chơi tự chọn để nhân giống ('' là tự
       động như cũ). Chỉ giữ khi bể còn ít nhất hai con cùng loài đó;
       không đổi tỉ lệ cá con, không thưởng thêm. */
    breedSpecies: ''
  };
}
function newState(now) {
  return {
    version: 2, coins: 80, level: 1, exp: 0, loc: 0,
    rod: 'tre', rods: ['tre'], bait: 'giun', baits: {},
    upgrades: { basket:0, line:0, hook:0, charm:0, net:0 },
    basket: [], collection: {},
    tank: { level:0, fish:[], food:80, clean:90, decor:[], decorOff:[], bg:'xanh', bgs:['xanh'],
            pending:0, breedReady:0 },
    cat: { bond: 0, lastPet: 0 }, corner: [],
    nets: {}, quests: { date:'', ids:[], claimed:[] }, daily: {},
    claimedAch: [], settings: { music:true, sfx:true, fx:true },
    tutorialSeen: false, created: now, lastTick: now, playSeconds: 0,
    stats: { caught:0, casts:0, sold:0, coinsEarned:0, golden:0, rainbow:0, legendary:0,
             rare:0, bred:0, escaped:0, snapped:0, treasure:0, trash:0, netFish:0,
             biggest:0, biggestName:'', bestRarity:-1, bestName:'',
             ordersDone:0, setsDone:0, crafted:0, weeklyDone:0,
             catGifts:0, cluesDone:0, exhibitions:0, bestTankScore:0, seasonDone:0, challengesDone:0,
             guestsDone:0, guestRepeatsDone:0, catGames:0, catGameWins:0 },
    v8: newV8(), v13: newV13()
  };
}
/* Lấy (và tự bù nếu thiếu) khối trạng thái v8. Mọi API v8 đi qua đây nên
   state cũ chưa qua deserialize, hoặc save v8 bị thiếu trường, đều không sập. */
function v8of(s) {
  if (!s.v8 || typeof s.v8 !== 'object') s.v8 = newV8();
  var v = s.v8, d = newV8();
  Object.keys(d).forEach(function (k) { if (v[k] === undefined) v[k] = d[k]; });
  /* Chỉ bù trường thiếu, KHÔNG thay object: rollCatch giữ tham chiếu buffs
     trong lúc rollSpecies gọi lại v8of — thay object là trừ lượt vào bản cũ. */
  if (!v.buffs || typeof v.buffs !== 'object') v.buffs = {};
  if (!v.weekly || typeof v.weekly !== 'object') v.weekly = {};
  Object.keys(d.buffs).forEach(function (k) {
    if (v.buffs[k] === undefined) v.buffs[k] = d.buffs[k];
  });
  Object.keys(d.weekly).forEach(function (k) {
    if (v.weekly[k] === undefined) v.weekly[k] = d.weekly[k];
  });
  if (!Array.isArray(v.orders)) v.orders = [];
  if (!Array.isArray(v.claimedSets)) v.claimedSets = [];
  if (!v.items || typeof v.items !== 'object') v.items = {};
  if (!v.exhibition || typeof v.exhibition !== 'object') v.exhibition = { week: '', tier: 0 };
  if (v.exhibition.week === undefined) v.exhibition.week = '';
  if (v.exhibition.tier === undefined) v.exhibition.tier = 0;
  if (v.clue && (!SPECIES_BY_ID[v.clue.sp] || !CLUE_CONDITIONS[v.clue.condition]))
    v.clue = null;                              // manh mối hỏng thì sinh lại, không sập
  if (!Array.isArray(v.weekly.goals)) v.weekly.goals = [];
  if (!Array.isArray(v.weekly.claimed)) v.weekly.claimed = [];
  if (!v.weekly.metrics || typeof v.weekly.metrics !== 'object') v.weekly.metrics = {};
  if (!v.records || typeof v.records !== 'object') v.records = d.records;
  Object.keys(d.records).forEach(function (k) {
    if (v.records[k] === undefined) v.records[k] = d.records[k];
  });
  if (!v.records.streak || typeof v.records.streak !== 'object')
    v.records.streak = d.records.streak;
  Object.keys(d.records.streak).forEach(function (k) {
    if (v.records.streak[k] === undefined) v.records.streak[k] = d.records.streak[k];
  });
  if (!v.records.castsByLoc || typeof v.records.castsByLoc !== 'object')
    v.records.castsByLoc = {};
  if (!v.season || typeof v.season !== 'object') v.season = d.season;
  Object.keys(d.season).forEach(function (k) {
    if (v.season[k] === undefined) v.season[k] = d.season[k];
  });
  if (!Array.isArray(v.season.goals)) v.season.goals = [];
  if (!Array.isArray(v.season.claimed)) v.season.claimed = [];
  if (!v.season.metrics || typeof v.season.metrics !== 'object') v.season.metrics = {};
  if (v.season.id && !SEASONS[v.season.id]) v.season = d.season;   // mùa hỏng thì sinh lại
  if (v.challenge && ['big', 'streak', 'rare'].indexOf(v.challenge.kind) < 0)
    v.challenge = null;                         // thử thách hỏng thì sinh lại
  if (!v.guests || typeof v.guests !== 'object') v.guests = d.guests;
  Object.keys(d.guests).forEach(function (k) {
    if (v.guests[k] === undefined) v.guests[k] = d.guests[k];
  });
  if (!v.guests.progress || typeof v.guests.progress !== 'object')
    v.guests.progress = {};
  /* Đơn quý lặp lại hỏng (thiếu ô, loài không có thật) thì bỏ để sinh
     lại; cá đã góp của 8 đơn viết sẵn không bị đụng vào. */
  if (v.guests.repeat && (!Array.isArray(v.guests.repeat.slots) ||
      !v.guests.repeat.slots.length ||
      v.guests.repeat.slots.some(function (x) {
        return !x || (x.sp && !SPECIES_BY_ID[x.sp]) ||
          (x.loc !== undefined && !LOCATIONS[x.loc]);
      }))) v.guests.repeat = null;
  if (!v.village || typeof v.village !== 'object') v.village = d.village;
  if (!v.village.catGame || typeof v.village.catGame !== 'object')
    v.village.catGame = d.village.catGame;
  if (!Array.isArray(v.village.catGame.guesses)) v.village.catGame.guesses = [];
  /* Chỉ giữ ô giỏ có thật, không trùng: save sửa tay không ăn thêm lượt
     đoán hay làm UI vẽ giỏ không tồn tại. */
  v.village.catGame.guesses = v.village.catGame.guesses.filter(function (x, i, a) {
    return x === Math.floor(x) && x >= 0 && x < 4 && a.indexOf(x) === i;
  }).slice(0, 4);
  if (typeof v.village.catGame.date !== 'string') v.village.catGame.date = '';
  v.village.catGame.done = !!v.village.catGame.done;
  v.village.catGame.won = !!v.village.catGame.won && v.village.catGame.done;
  if (!v.village.letters || typeof v.village.letters !== 'object')
    v.village.letters = {};
  /* Bản đồ kho báu (đợt 14): kẹp mọi số về miền thật, kỷ vật chỉ giữ
     chỉ số nơi có thật không trùng. Đủ mảnh mà mất nơi đích, hoặc nơi
     đích không có thật/chưa mở, thì neo về nơi cao nhất đã mở thay vì
     xóa tiến độ — save hỏng không bao giờ kẹt người chơi. */
  if (!v.treasureMap || typeof v.treasureMap !== 'object')
    v.treasureMap = d.treasureMap;
  var tm = v.treasureMap;
  Object.keys(d.treasureMap).forEach(function (k) {
    if (tm[k] === undefined) tm[k] = d.treasureMap[k];
  });
  function tmInt(x, lo, hi) {
    x = Math.floor(x);
    return isFinite(x) ? clamp(x, lo, hi) : lo;
  }
  tm.pieces = tmInt(tm.pieces, 0, TREASURE_MAP.pieces);
  tm.since = tmInt(tm.since, 0, TREASURE_MAP.pityFish - 1);
  tm.dig = tmInt(tm.dig, 0, TREASURE_MAP.digFish - 1);
  tm.opened = tmInt(tm.opened, 0, 1e9);
  tm.keepsakes = (Array.isArray(tm.keepsakes) ? tm.keepsakes : [])
    .filter(function (x, i, a) {
      return x === Math.floor(x) && x >= 0 && x < LOCATIONS.length &&
        a.indexOf(x) === i;
    });
  tm.target = tm.target === Math.floor(tm.target) &&
    tm.target >= 0 && tm.target < LOCATIONS.length ? tm.target : -1;
  if (tm.target >= 0 || tm.pieces >= TREASURE_MAP.pieces) {
    if (tm.target < 0 || !locUnlocked(s, tm.target)) {
      var tmOpen = unlockedLocs(s);
      tm.target = tmOpen[tmOpen.length - 1];
    }
    tm.pieces = TREASURE_MAP.pieces; tm.since = 0;
  } else tm.dig = 0;
  /* Ghim sổ cá (đợt 15): chỉ giữ id loài có thật và còn chưa gặp.
     Save cũ không có trường này thì trường rỗng ở trên tự bù; save
     sửa tay ghim loài đã có/loài lạ thì dọn lặng lẽ, không đụng sổ. */
  if (typeof v.pinnedSpecies !== 'string' || !SPECIES_BY_ID[v.pinnedSpecies] ||
      (s.collection && s.collection[v.pinnedSpecies] &&
       s.collection[v.pinnedSpecies].n > 0)) v.pinnedSpecies = '';
  /* Cặp đã chọn (đợt 16): chỉ giữ id loài có thật và bể còn ít nhất
     hai con loài đó. Bán/đưa một con về giỏ, save cũ thiếu trường hay
     save sửa tay đều về tự động lặng lẽ, không đụng cá hay tiến độ. */
  if (typeof v.breedSpecies !== 'string' || !SPECIES_BY_ID[v.breedSpecies] ||
      !s.tank || !Array.isArray(s.tank.fish) ||
      s.tank.fish.filter(function (f) { return f && f.sp === v.breedSpecies; }).length < 2)
    v.breedSpecies = '';
  if (!v.records.seeded) seedRecords(s, v);
  v.shells = Math.max(0, Math.floor(v.shells) || 0);
  v.reputation = Math.max(0, Math.floor(v.reputation) || 0);
  return v;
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
/* `locIndex` tùy chọn (v16): không truyền thì đúng số cũ cho mọi chỗ
   hỏi trời nói chung. Trong Hang Nước Ngầm mây/đêm/trăng ngoài núi
   không chạm tới mặt nước nên không cộng gì; chỉ mưa ngoài hang làm
   mạch nước dâng (+0,15, mưa cá/nước dâng mạnh thêm +0,35 như cũ).
   Nhờ vậy cá hang câu được như nhau ngày hay đêm, và Hồ Trăng vẫn là
   nơi của đêm trăng tròn chứ không bị hang nuốt mất bản sắc. */
function envRareBonus(env, locIndex) {
  var b = 0;
  var cave = !!(LOCATIONS[locIndex] && LOCATIONS[locIndex].kind === 'cave');
  if (env.weather === 'mua') b += 0.15;
  if (!cave && env.weather === 'may') b += 0.06;
  if (!cave && env.night) b += 0.10;
  if (env.event === 'muaca') b += 0.35;
  if (!cave && env.event === 'trangtron') b += 0.60;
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
/* opts v13 (tùy chọn): { zone:'near'|'mid'|'far', hotspotHit:bool }.
   Không truyền opts (app/test cũ) = vùng giữa, không ổ cá: hệ số 1,
   thời gian cắn y hệt bản v12 kể cả thứ tự rng. */
function biteDelay(s, env, rng, castQuality, opts) {
  opts = opts || {};
  var g = gear(s);
  var base = 2.2 + rng() * 3.0;                       // 2.2–5.2 giây
  var mul = (1 - g.bite * 0.6) * zoneOf(opts.zone).biteMul;
  if (opts.hotspotHit) mul *= HOTSPOT.biteMul;         // ổ cá: cắn nhanh rõ rệt
  if (env.weather === 'mua') mul *= 0.85;
  if (env.event === 'muaca') mul *= 0.6;
  if (castQuality) mul *= 1 - castQuality * 0.2;      // quăng trúng vùng vàng
  var v = v8of(s);
  if (v.buffs.swift > 0) mul *= 0.65;                 // Thính Thơm (xưởng v8)
  if (v.weekly.featured === s.loc) mul *= 0.9;         // nơi của tuần lễ
  var se = SEASONS[v.season.id];
  if (se && se.locs.indexOf(s.loc) >= 0) mul *= 0.95;  // nơi đẹp của mùa (đợt 4)
  if (s.corner.indexOf('daigo') >= 0) mul *= 0.95;     // Đài Gỗ Cũ (đợt 6)
  return Math.max(0.9, base * mul);
}

/* ---------- Tung cá ---------- */
/* Cân nặng là hàm xác định của chiều dài (đợt 4 tách ra để sổ kỷ lục suy
   được con nặng nhất của save cũ từ kỷ lục chiều dài trong collection,
   không phải bịa số). */
function kgOf(size) {
  return Math.max(0.02, Math.round(Math.pow(size / 30, 3) * 0.45 * 100) / 100);
}
function makeFish(sp, rng, opts) {
  opts = opts || {};
  var loc = LOCATIONS[sp.loc], rar = RARITIES[sp.rarity];
  var sizeMul = 0.72 + Math.pow(rng(), 1.6) * 0.85;   // thỉnh thoảng con thật to
  if (opts.small) sizeMul = 0.45 + rng() * 0.2;
  if (opts.big) sizeMul = 1.08 + Math.pow(rng(), 1.3) * 0.48;   // lưới cá to (đợt 3)
  if (opts.sizeMul) sizeMul *= opts.sizeMul;   // v13: vùng nước / ổ cá (giá đi theo cỡ)
  var size = Math.round(sp.baseSize * sizeMul * 10) / 10;
  var variant = opts.variant || '';
  var price = 14 * loc.priceMul * rar.priceMul * (0.7 + sizeMul * 0.55);
  if (variant === 'vang') price *= 6;
  if (variant === 'cauvong') price *= 18;
  return { sp: sp.id, size: size, kg: kgOf(size), variant: variant,
           price: Math.max(4, Math.round(price)),
           exp: Math.round(rar.exp * (1 + sp.loc * 0.35) * (variant ? 2.2 : 1)),
           growth: 0, name: '' };
}
/* opts (v8, tùy chọn): { rareBonus, missingMul } — buff xưởng chỉ truyền vào
   từ rollCatch (câu tay), lưới bị động không ăn buff cũng không trừ lượt. */
function rollSpecies(s, locIndex, env, rng, castQuality, opts) {
  opts = opts || {};
  var bonus = gear(s).rare + envRareBonus(env, locIndex) + (castQuality || 0) * 0.25 +
              (opts.rareBonus || 0);
  if (v8of(s).weekly.featured === locIndex) bonus += 0.18;   // tuần lễ bờ nước
  /* Mùa mềm (đợt 4): nơi đẹp của mùa +0,06 cá hiếm (một phần ba tuần lễ,
     vì loài của mùa nhiều khi đã là cá Hiếm; +0,10 đo ra giá trị cá
     +13% suốt ba tháng, quá tay cho một bonus mềm),
     loài của mùa ở mọi nơi gấp đôi trọng số. Không khóa loài nào theo
     mùa: loài nào cũng vẫn câu được quanh năm, kể cả bằng lưới. Chưa
     gọi ensureV8 thì season rỗng và phân bố y hệt bản cũ. */
  var se = SEASONS[v8of(s).season.id];
  if (se && se.locs.indexOf(locIndex) >= 0) bonus += 0.06;
  var pool = SPECIES.filter(function(sp){ return sp.loc === locIndex; });
  var weights = pool.map(function (sp) {
    var w = RARITIES[sp.rarity].weight / pool.filter(function(p){return p.rarity===sp.rarity;}).length;
    /* v13: vùng gần bờ có bonus âm; kẹp sàn 0,05 để không loài nào bị
       khóa cứng (trọng số 0/âm) dù cộng dồn mọi hệ số. Bonus dương như
       mọi đường cũ thì sàn không bao giờ chạm. */
    if (sp.rarity >= 2) w *= Math.max(0.05, 1 + bonus * (sp.rarity - 0.6));
    else if (sp.rarity === 1) w *= Math.max(0.05, 1 + bonus * 0.5);
    if (sp.night) w *= env.night ? (env.event === 'trangtron' ? 3.2 : 2.0) : 0.45;
    if (opts.missingMul && !(s.collection[sp.id] && s.collection[sp.id].n > 0))
      w *= opts.missingMul;                                   // Thính Cá Lạ
    if (opts.nightMul && sp.night) w *= opts.nightMul;        // lưới cá đêm (đợt 3)
    if (opts.targetMul && sp.id === opts.targetSp) w *= opts.targetMul;  // manh mối
    if (se && sp.index === se.fishIndex) w *= 2;              // loài của mùa (đợt 4)
    return w;
  });
  var total = weights.reduce(function(a,b){return a+b;}, 0), r = rng() * total;
  for (var i = 0; i < pool.length; i++) { r -= weights[i]; if (r <= 0) return pool[i]; }
  return pool[0];
}
/* Lõi tung một lượt câu tay, KHÔNG trừ buff/ổ cá gì cả (v13). Người gọi
   quyết định lúc trừ: rollCatch cũ trừ ngay như v12; prepareCast giữ
   chỗ (reservation) rồi commitCastBite mới trừ lúc cá cắn thật, nên thu
   cần trước khi cắn không mất buff và kết quả bóng cá không roll lại.
   opts: { zone, hotspotHit, buffs:{swift,rare,missing,treasure} (bool),
           monsters:bool, baitId } */
function rollCatchCore(s, locIndex, env, rng, castQuality, opts) {
  opts = opts || {};
  var zone = zoneOf(opts.zone), fl = opts.buffs || {};
  /* Thủy quái xét TRƯỚC rác/kho báu để tỉ lệ ghi trong MONSTERS là tỉ lệ
     thật mỗi lượt câu tay đủ điều kiện, không bị pha loãng. Sai một điều
     kiện thì chance = 0 và không tiêu cả lượt rng. */
  if (opts.monsters) {
    var mc = monsterChance(s, locIndex, env, zone.id,
      { hotspotHit: !!opts.hotspotHit, baitId: opts.baitId });
    if (mc.chance > 0 && rng() < mc.chance)
      return makeMonsterResult(mc.monster, rng, zone.id);
  }
  var treasureP = fl.treasure ? 0.07 : 0.035;
  var trashP = fl.treasure ? 0.02 : 0.04;
  var r = rng();
  if (r < treasureP) return { type:'treasure', zone: zone.id,
    coins: Math.round((60 + rng() * 160) * LOCATIONS[locIndex].priceMul), exp: 20 };
  if (r < treasureP + trashP) return { type:'trash', zone: zone.id,
    name: TRASH[Math.floor(rng() * TRASH.length)],
    coins: 3 + Math.floor(rng() * 8), exp: 4 };
  var buffRare = fl.rare ? 0.30 : 0;
  var placeRare = zone.rareBonus + (opts.hotspotHit ? HOTSPOT.rareBonus : 0);
  /* Manh mối cá quý (đợt 3): câu đúng nơi + đúng điều kiện thì loài trong
     manh mối dễ xuất hiện gấp 3, và con cá được đánh dấu để recordCatch
     biết là bắt đúng điều kiện mà không cần app truyền thêm gì. Chỉ câu
     tay: lưới đi đường rollSpecies riêng nên không ăn cũng không hoàn
     thành manh mối. Dấu chỉ có tác dụng khi cá thật sự lên bờ
     (recordCatch), nên chuẩn bị sớm ở v13 không hoàn thành oan. */
  var clue = v8of(s).clue;
  var clueOn = !!(clue && !clue.done && clue.loc === locIndex && clueConditionMet(clue, env));
  var sp = rollSpecies(s, locIndex, env, rng, castQuality,
    { rareBonus: buffRare + placeRare, missingMul: fl.missing ? 4 : 0,
      targetSp: clueOn ? clue.sp : '', targetMul: clueOn ? 3 : 0 });
  var v = rng(), variant = '';
  var vBonus = Math.max(0.3, 1 + gear(s).rare + envRareBonus(env, locIndex) + buffRare + placeRare);
  if (v < 0.004 * vBonus) variant = 'cauvong';
  else if (v < 0.022 * vBonus) variant = 'vang';
  var fish = makeFish(sp, rng, { variant: variant,
    sizeMul: zone.sizeMul * (opts.hotspotHit ? HOTSPOT.sizeMul : 1) });
  if (clueOn && sp.id === clue.sp) fish.clue = clue.id;
  return { type:'fish', zone: zone.id, fish: fish };
}
/* Trừ đúng một lần phần buff một lượt đã dùng. Luật v8 giữ nguyên:
   swift/treasure trừ mỗi lượt cắn (kể cả rác/kho báu/thủy quái, vì chúng
   đã đổi thời gian chờ/tỉ lệ của lượt đó); rare/missing chỉ trừ khi ra cá
   thường thật — thủy quái không ăn hai buff này nên không trừ. */
function consumeCastBuffs(s, flags, type) {
  var b = v8of(s).buffs, used = {};
  ['swift', 'treasure'].forEach(function (k) {
    if (flags && flags[k] && b[k] > 0) { b[k]--; used[k] = true; }
  });
  if (type === 'fish') ['rare', 'missing'].forEach(function (k) {
    if (flags && flags[k] && b[k] > 0) { b[k]--; used[k] = true; }
  });
  return used;
}
function buffFlagsOf(s) {
  var b = v8of(s).buffs;
  return { swift: b.swift > 0, rare: b.rare > 0,
    missing: b.missing > 0, treasure: b.treasure > 0 };
}
/* Đường cũ, tương thích ngược: không opts = vùng giữa, không ổ cá,
   không thủy quái, trừ buff ngay — tỉ lệ và thứ tự rng y hệt v12 (chỉ
   thêm trường zone:'mid' trong kết quả). App v13 dùng prepareCast;
   ai vẫn muốn thủy quái qua đường này thì truyền { monsters:true, zone }. */
function rollCatch(s, locIndex, env, rng, castQuality, opts) {
  opts = opts || {};
  var flags = buffFlagsOf(s);
  var res = rollCatchCore(s, locIndex, env, rng, castQuality,
    { zone: opts.zone, hotspotHit: !!opts.hotspotHit, buffs: flags,
      monsters: !!opts.monsters, baitId: opts.baitId });
  consumeCastBuffs(s, flags, res.type);
  return res;
}

/* ---------- Minigame kéo cá ----------
   Giữ = kéo (lực căng tăng, tiến độ tăng khi trong vùng an toàn),
   nhả = xả dây (lực căng giảm). Cá giãy theo đợt đẩy lực căng lên.
   Căng quá 100 một lúc -> đứt dây; lỏng quá lâu -> cá thoát. */
/* opts v13 (tùy chọn): { zone, perfectHook:bool, reaction:giây }.
   Không opts = vùng giữa, móc thường như v12 (kiểu giãy vẫn theo loài).
   Cá thủy quái (fish.monsterId) đi đường fight riêng ở dưới. */
function createFight(s, fish, rng, opts) {
  opts = opts || {};
  var perfect = opts.perfectHook !== undefined ? !!opts.perfectHook
    : (opts.reaction !== undefined && hookQuality(opts.reaction).perfect);
  if (fish && fish.monsterId && MONSTER_BY_ID[fish.monsterId])
    return createMonsterFight(s, fish, rng, opts, perfect);
  var sp = SPECIES_BY_ID[fish.sp], g = gear(s), zone = zoneOf(opts.zone);
  var strength = RARITIES[sp.rarity].strength * (fish.variant ? 1.2 : 1) *
                 (0.85 + fish.size / Math.max(10, sp.baseSize) * 0.2) * zone.difficulty;
  var pattern = fightPatternOf(sp);
  return { fish: fish, monster: null, monsterId: '',
           progress: 6 + (perfect ? PERFECT_HOOK.progressBonus : 0),
           tension: perfect ? 44 : 32, time: 0, loose: 0, over: 0,
           safeLo: Math.max(8, 30 - g.safe * 0.5), safeHi: Math.min(94, 72 + g.safe * 0.7),
           strength: strength, power: g.power, phase: (rng ? rng() : Math.random()) * 10,
           zone: zone.id, perfectHook: perfect,
           pattern: pattern, patternName: FIGHT_PATTERNS[pattern].name,
           stage: 'calm', stageName: 'Đang yên', direction: 0,
           struggleIntensity: 0, finalBurst: 0, finalBurstDone: false,
           legendary: sp.rarity === 4, lineHealth: 100, timeLimit: 75,
           struggling: false, done: null };
}
/* Cân bằng lại đợt 3 v8 (mô phỏng 300 lượt/tổ hợp, xem RESEARCH-V8.md):
   bản cũ cần tre kéo cá Hiếm trung vị 24,5s, Huyền Thoại 66,7s và cá
   Huyền Thoại Cầu Vồng không bắt nổi (thoát ở trần 75s); cuối game thì
   ngược lại, giữ lì một mạch là xong trong ~1s, mất hẳn minigame.
   Ba sửa: nhả tay lúc cá giãy xả được dây thật (6 -> 16, trước đây cá
   khỏe kéo ngược còn mạnh hơn tốc độ xả), tiến độ vùng xanh nhanh hơn
   và bớt phạt cá khỏe (13,5/strength^0,72 -> 17,5/strength^0,6), tụt
   tiến độ lúc giãy nhẹ hơn (2,4 -> 1,4). Lực cần ăn vào tốc độ kéo theo
   log (cần cuối lực x4,62 chỉ kéo nhanh ~x1,84) vì vùng xanh rộng đã là
   phần thưởng lớn của đồ xịn; không có giảm dần này thì cuối game cá
   Huyền Thoại chỉ còn 2,6s và không cần nhả tay lần nào.
   V13 giữ nguyên các số gốc đó; bốn kiểu giãy chỉ đổi NHỊP và hệ số quanh
   1 (xem FIGHT_PATTERNS) nên cá thường không thành khó hay nhàm, và mô
   phỏng test v13 đo lại thời gian từng kiểu. */
function reelPower(power) { return 1 + 0.55 * Math.log(Math.max(1, power)); }
/* Nhịp giãy xác định của một kiểu tại thời điểm t: trả cường độ 0..1
   (0 = yên). Không rng trong lúc kéo: cùng phase thì cùng nhịp, test và
   animation khớp nhau từng khung. */
function struggleWave(pattern, t, phase) {
  if (pattern === 'gentle') {           // hiền: sóng thấp, giãy thưa và nhẹ
    var g = Math.sin(t * 1.4 + phase) + Math.sin(t * 3.4 + phase * 2) * 0.4;
    return clamp((g - 0.72) / 0.7, 0, 1);
  }
  if (pattern === 'stubborn') {         // lì: đợt dài, đều, ít khi buông hẳn
    var b = Math.sin(t * 0.85 + phase) + Math.sin(t * 2.2 + phase * 2) * 0.3;
    return clamp((b - 0.05) / 1.1, 0, 1) * 0.8;
  }
  if (pattern === 'surger') {           // lao từng đợt: yên lâu rồi lao mạnh
    var c = ((t + phase) % 5.2 + 5.2) % 5.2;
    if (c > 1.5) return 0;
    return Math.sin(c / 1.5 * Math.PI);            // vào/ra đợt mượt
  }
  /* erratic — đảo khó đoán: ba sóng lệch nhịp, đợt ngắn dài không đều */
  var e = Math.sin(t * 2.3 + phase) + Math.sin(t * 5.7 + phase * 3) * 0.7 +
          Math.sin(t * 0.7 + phase * 5) * 0.45;
  return clamp((e - 0.55) / 1.2, 0, 1);
}
function stepFight(f, dt, holding) {
  if (f.done) return f;
  if (f.monsterId) return stepMonsterFight(f, dt, holding);
  f.time += dt;
  var pat = FIGHT_PATTERNS[f.pattern] || FIGHT_PATTERNS.gentle;
  var inten = struggleWave(f.pattern, f.time, f.phase);
  /* Huyền thoại có đúng một đợt giãy cuối khi gần bờ: 1,8 giây giãy hết
     sức, qua rồi không lặp lại kể cả tiến độ tụt xuống. */
  if (f.legendary && !f.finalBurstDone && f.progress >= 82) {
    f.finalBurst = 1.8; f.finalBurstDone = true;
  }
  var bursting = f.finalBurst > 0;
  if (bursting) { f.finalBurst = Math.max(0, f.finalBurst - dt); inten = 1; }
  f.struggleIntensity = inten;
  f.struggling = inten > 0.12;
  f.stage = bursting ? 'final-burst' : f.struggling ? 'struggling' : 'calm';
  f.stageName = bursting ? 'Giãy cuối!' : f.struggling ? pat.struggleText : 'Đang yên';
  /* Hướng bơi cho animation: cá đảo đổi hướng theo sóng nhanh, cá lao
     chạy thẳng ra xa, còn lại lắc chậm. -1 trái, 0 yên, 1 phải/ra xa. */
  f.direction = !f.struggling ? 0
    : f.pattern === 'surger' ? 1
    : f.pattern === 'erratic'
      ? (Math.sin(f.time * 5.7 + f.phase * 3) >= 0 ? 1 : -1)
      : (Math.sin(f.time * 0.9 + f.phase) >= 0 ? 1 : -1);
  var pull = f.struggling ? (0.45 + 0.55 * inten) * pat.pullMul *
    (bursting ? 1.12 : 1) : 0;
  if (holding) f.tension += (30 + (f.struggling ? 26 * f.strength * pull : 4)) * dt;
  else f.tension -= (f.struggling ? 21 : 34) * dt;
  if (f.struggling && !holding) f.tension += 10 * f.strength * pull * dt;
  f.tension = clamp(f.tension, 0, 112);
  var inSafe = f.tension >= f.safeLo && f.tension <= f.safeHi;
  var rp = reelPower(f.power);
  if (holding && inSafe)
    f.progress += (17.5 * rp / Math.pow(f.strength, 0.6)) * pat.progressMul *
      (f.struggling ? 1 : pat.calmMul) * dt;
  else if (holding && f.tension > f.safeHi) f.progress += 3.2 * rp * dt;
  else if (!holding)
    f.progress -= (f.struggling ? 1.4 * f.strength * pat.decayMul : 0.5) * dt;
  f.progress = clamp(f.progress, 0, 100);
  f.over = f.tension >= 100 ? f.over + dt : Math.max(0, f.over - dt * 2);
  f.loose = f.tension < 12 ? f.loose + dt : Math.max(0, f.loose - dt * 2);
  /* lineHealth của cá thường chỉ là thước hiện cho UI suy từ 'over';
     luật đứt vẫn là luật v12 (căng >=100 quá 0,55s). */
  f.lineHealth = clamp(100 - f.over / 0.55 * 100, 0, 100);
  if (f.progress >= 100) f.done = 'caught';
  else if (f.over > 0.55) f.done = 'snapped';
  else if (f.loose > 2.6 || f.time > f.timeLimit) f.done = 'escaped';
  return f;
}

/* ---------- Fight thủy quái (v13) ----------
   Trận dài 1-2 phút với đồ phù hợp, năm giai đoạn theo tiến độ (chỉ tiến,
   không lùi): lao ra xa -> lặn sâu -> quẫy mạnh -> giả vờ mệt -> giật
   bất ngờ/đợt cuối. Vùng an toàn hẹp hơn cá thường; độ bền dây là tài
   nguyên THẬT: chỉ giảm khi lực căng vào vùng đỏ (trên safeHi), giảm
   càng nhanh khi căng càng cao và đồ càng yếu so với con quái. TUYỆT ĐỐI
   không có rng trong trận: chơi đúng (giữ lực căng trong vùng xanh, nhả
   khi nó giãy) thì dây không bao giờ tự đứt. Đồ yếu thua vì vật lý chứ
   không vì may rủi: sức kéo ngược của quái lớn hơn tốc độ xả dây, nên
   dù nhả tay lực căng vẫn bị lôi vào vùng đỏ mỗi đợt giãy và dây mòn
   hết trước khi tiến độ kịp đầy. Trần 75s của cá thường không áp dụng;
   trần 360s chỉ để trận bỏ dở không kéo vô hạn. */
function createMonsterFight(s, fish, rng, opts, perfect) {
  var m = MONSTER_BY_ID[fish.monsterId], g = gear(s);
  var ratio = m.requiredPower / Math.max(0.2, g.power);   // >1 = đồ yếu hơn quái
  return { fish: fish, monster: m, monsterId: m.id,
           progress: 4 + (perfect ? PERFECT_HOOK.monsterProgressBonus : 0),
           tension: perfect ? 46 : 36, time: 0, loose: 0, over: 0,
           safeLo: clamp(40 + m.tier * 1.2 - g.safe * 0.25, 26, 48),
           safeHi: clamp(67 - m.tier * 1.4 + g.safe * 0.35, 58, 84),
           strength: m.strength, power: g.power, gearRatio: ratio,
           lineLevel: s.upgrades.line,
           gearVerdict: ratio > 1.35 ? 'weak' : ratio > 0.95 ? 'risky'
             : ratio > 0.62 ? 'fit' : 'strong',
           phase: (rng ? rng() : Math.random()) * 10,
           zone: zoneOf(opts.zone || fish.zone).id, perfectHook: perfect,
           pattern: 'monster', patternName: m.name,
           stage: 'run', stageName: MONSTER_STAGES[0].name, stageIndex: 0,
           stageTime: 0, direction: 1, struggleIntensity: 0,
           finalBurst: 0, finalBurstDone: false, legendary: false,
           lineHealth: 100, timeLimit: 360, struggling: false, done: null };
}
function stepMonsterFight(f, dt, holding) {
  f.time += dt; f.stageTime += dt;
  /* Giai đoạn theo tiến độ, chỉ tiến không lùi */
  while (f.stageIndex < MONSTER_STAGES.length - 1 &&
         f.progress >= MONSTER_STAGES[f.stageIndex + 1].at) {
    f.stageIndex++; f.stageTime = 0;
  }
  var st = MONSTER_STAGES[f.stageIndex];
  f.stage = st.id; f.stageName = st.name;
  /* Nhịp giãy trong giai đoạn: chu kỳ cố định, vào/ra mượt; giai đoạn
     giả vờ mệt yên hẳn để người chơi tưởng sắp xong. Đợt cuối mở màn
     bằng cú giật bất ngờ 2,5s hết sức. */
  var inten = 0;
  if (st.id === 'final' && f.stageTime < 2.5) inten = 1;
  else if (st.cycle) {
    var c = ((f.stageTime + f.phase) % st.cycle + st.cycle) % st.cycle;
    if (c < st.burst) inten = 0.55 + 0.45 * Math.sin(c / st.burst * Math.PI);
  }
  f.struggleIntensity = inten;
  f.struggling = inten > 0.12;
  f.finalBurst = st.id === 'final' && f.stageTime < 2.5 ? 2.5 - f.stageTime : 0;
  f.direction = !f.struggling ? 0
    : st.id === 'thrash' || st.id === 'final'
      ? (Math.sin(f.time * 4.6 + f.phase * 2) >= 0 ? 1 : -1) : 1;
  var pull = 33 * Math.pow(f.gearRatio, 1.15) * st.pullMul * inten;
  if (holding) f.tension += (23 + pull + (f.struggling ? 0 : 3)) * dt;
  else f.tension += (pull * 0.88 - (f.struggling ? 29 : 36)) * dt;
  f.tension = clamp(f.tension, 0, 115);
  var inSafe = f.tension >= f.safeLo && f.tension <= f.safeHi;
  /* Đồ xịn hơn quái kéo nhanh hơn nhưng có trần, để cả cần cuối cũng
     phải đánh một trận thật; đồ yếu kéo chậm hẳn. */
  var gearMul = clamp(Math.pow(1 / f.gearRatio, 0.5), 0.55, 1.15);
  if (holding && inSafe)
    f.progress += 3.9 * gearMul * st.progressMul *
      (f.struggling ? 0.65 : 1) * dt;
  else if (holding && f.tension > f.safeHi)
    f.progress += 0.9 * gearMul * dt;          // cố kéo vùng đỏ: được ít, mòn dây nhiều
  else if (!holding)
    f.progress -= (f.struggling ? st.decay : 0.06) * dt;
  f.progress = clamp(f.progress, 0, 100);
  /* Độ bền dây: chỉ vùng đỏ mới mòn. Sâu trong đỏ + đồ yếu = mòn nhanh;
     dây nâng cấp chịu tốt hơn. Trong vùng xanh dây không mất một điểm. */
  if (f.tension > f.safeHi) {
    var red = (f.tension - f.safeHi) / Math.max(8, 100 - f.safeHi);
    f.lineHealth -= (0.7 + 7.5 * red * red + (f.tension >= 100 ? 6 : 0)) *
      Math.pow(f.gearRatio, 1.3) / (1 + f.lineLevel * 0.14) * dt;
  }
  f.lineHealth = clamp(f.lineHealth, 0, 100);
  f.over = f.tension >= 100 ? f.over + dt : Math.max(0, f.over - dt * 2);
  f.loose = f.tension < 14 ? f.loose + dt : Math.max(0, f.loose - dt * 2);
  if (f.progress >= 100) f.done = 'caught';
  else if (f.lineHealth <= 0) f.done = 'snapped';
  else if (f.loose > 4.5 || f.time > f.timeLimit) f.done = 'escaped';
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
function bump(s, metric, n) {
  n = n || 1;
  s.daily[metric] = (s.daily[metric] || 0) + n;
  var v = v8of(s);
  v.weekly.metrics[metric] = (v.weekly.metrics[metric] || 0) + n;
  if (v.season.key)                             // mục tiêu mùa đếm chung một chỗ
    v.season.metrics[metric] = (v.season.metrics[metric] || 0) + n;
  if (metric === 'cast')                        // sổ kỷ lục: lượt quăng theo nơi
    v.records.castsByLoc[s.loc] = (v.records.castsByLoc[s.loc] || 0) + n;
}
function locUnlocked(s, i) { return s.level >= LOCATIONS[i].level; }
function levelTitle(s) {
  var t = TITLES[0].name;
  TITLES.forEach(function(x){ if (s.level >= x.level) t = x.name; });
  return t;
}
/* Danh hiệu hiện ra: danh hiệu v8 người chơi tự chọn nếu vẫn đang giữ,
   không thì danh hiệu theo cấp như cũ (đợt 4). UI cũ gọi titleOf là
   đúng ngay, không phải sửa chỗ hiện chữ. */
function titleOf(s) {
  var chosen = selectedTitle(s);
  return chosen ? chosen.name : levelTitle(s);
}
/* opts (đợt 4, tùy chọn): { now, source }. App cũ không truyền gì thì
   hiểu là câu tay và lấy giờ s.lastTick (app tick mỗi 20 giây nên lệch
   tối đa khoảng đó); collectNet truyền source:'net' để cá lưới vào kỷ
   lục kích cỡ nhưng không nuôi chuỗi kéo cá. */
function recordCatch(s, fish, env, opts) {
  opts = opts || {};
  var sp = SPECIES_BY_ID[fish.sp];
  /* Manh mối (đợt 3): dấu fish.clue do rollCatch gắn lúc cá cắn đúng nơi
     + đúng điều kiện; app cũng có thể truyền env thẳng vào đây. Cá thoát
     lúc kéo thì không tới được recordCatch nên không tính — đúng ý. */
  var v8 = v8of(s), clue = v8.clue;
  if (clue && !clue.done && fish.sp === clue.sp &&
      (fish.clue === clue.id || (env && clueConditionMet(clue, env)))) {
    clue.done = true; bump(s, 'clue');
  }
  if (fish.clue) delete fish.clue;
  var c = s.collection[fish.sp] ||
    (s.collection[fish.sp] = { n:0, best:0, vang:0, cauvong:0 });
  var isNew = c.n === 0;
  c.n++; if (fish.size > c.best) c.best = fish.size;
  /* Bắt đúng loài đang ghim (câu tay hay lưới đều đi qua đây) thì ghim
     tự gỡ; app chỉ ghi một dòng trong popup cá, không thưởng chồng. */
  if (v8.pinnedSpecies === fish.sp) v8.pinnedSpecies = '';
  if (fish.variant === 'vang') c.vang = (c.vang || 0) + 1;        // sổ biến thể v8
  if (fish.variant === 'cauvong') c.cauvong = (c.cauvong || 0) + 1;
  if (v8of(s).weekly.species === fish.sp) bump(s, 'featuredFish');
  s.stats.caught++; bump(s, 'catch');
  if (sp.rarity >= 2) { s.stats.rare++; bump(s, 'rare'); }
  if (sp.rarity === 4) s.stats.legendary++;
  if (fish.variant === 'vang') s.stats.golden++;
  if (fish.variant === 'cauvong') s.stats.rainbow++;
  if (fish.size > s.stats.biggest) { s.stats.biggest = fish.size; s.stats.biggestName = sp.name; }
  if (sp.rarity > s.stats.bestRarity) { s.stats.bestRarity = sp.rarity; s.stats.bestName = sp.name; }
  if (sp.night) bump(s, 'nightFish');
  var se = SEASONS[v8of(s).season.id];
  if (se && sp.index === se.fishIndex) bump(s, 'seasonFish');
  noteCatchRecords(s, fish, opts.now || s.lastTick, opts.source || 'hand');
  if ((opts.source || 'hand') === 'hand') noteChallengeCatch(s, fish);
  return isNew;
}
function fishValue(f) { return Math.round(f.price * (1 + (f.growth || 0))); }
/* Giá gốc trước chợ: giá trị con cá (kể cả phần đã lớn trong bể) cộng
   bonus thân thiết với Mochi. Đơn làng và Sổ Khách Quý cố ý dùng giá
   này, không dùng giá chợ: tiền công của đơn không đổi theo ngày, không
   ai phải canh ngày mới dám giao/góp cá, và không có vòng "chờ ngày cá
   được giá rồi nhân tiếp hệ số đơn". */
function baseSellPrice(s, f) {
  return Math.round(fishValue(f) * (1 + gear(s).sellBonus));
}

/* ---------- Chợ Sớm: giá cá theo ngày thật (đợt 11 v8) ----------
   Bảng giá là HÀM THUẦN của ngày lịch địa phương: không lưu vào save,
   không rng, mở lại game hay chuyển save cũ cũng ra đúng một bảng. Chọn
   bản an toàn hơn một "thị trường" biến động toàn bộ mọi loài:
   - Mỗi nơi đúng 1 loài được giá +20%, nên nơi nào đã mở cũng có một
     đích hôm nay; hoán vị theo chu kỳ 12 ngày nên đủ 12 loài của nơi
     đều tới lượt, không loài nào bị bỏ quên hay lặp trong cùng chu kỳ.
   - Mỗi ngày 1 nơi chợ đông +5% mọi cá của nơi đó (chu kỳ bằng số nơi,
     v16 là 7 ngày đủ 7 nơi; bảng vẫn hàm thuần của ngày). Cộng thẳng với loài được giá, trần đúng x1,25 — vẫn dưới hệ
     số đơn thấp nhất game (đơn cá Vàng x1,30 + tiền cố định) và dưới
     x1,50/x1,60 của Khách Quý, nên bán thẳng không nuốt vòng đơn.
   - Chỉ 3 loài Thường/Khá ở 3 nơi khác nhau bị -5%; không bao giờ ở Ao
     Làng, nơi chợ đông, cá Hiếm trở lên hay biến thể Vàng/Cầu Vồng.
     Cấp dưới 6 được giữ nguyên giá gốc ở mọi nơi. Cá lưới bị tự bán vì
     giỏ đầy cũng không bao giờ dưới giá gốc (xem collectNet): phần giảm
     chỉ chạm vào lần bán người chơi tự chọn và đã thấy giá trước.
   Không dự báo ngày mai, không chuỗi ngày, không hết hạn phạt: bỏ lỡ
   một ngày chỉ là không ăn một bonus nhỏ. Giá chợ chỉ vào sellPrice bán
   thẳng; kỷ lục vẫn là fish.price lúc câu, bể/xưởng/đơn giữ nguyên. */
var MARKET = { speciesBonus: 0.20, locationBonus: 0.05, lowDiscount: 0.05,
  lowCount: 3, maxMul: 1.25, minMul: 0.95, protectBelowLevel: 6 };
var marketCache = { dayNo: null, board: null };
function marketNow(s, now) {
  if (typeof now === 'number' && isFinite(now)) return now;
  if (s && typeof s.lastTick === 'number' && isFinite(s.lastTick)) return s.lastTick;
  return Date.now();
}
function marketHash(text) {                    // FNV-1a, ổn định mọi máy
  var x = 2166136261;
  for (var i = 0; i < text.length; i++) {
    x ^= text.charCodeAt(i);
    x = Math.imul(x, 16777619);
  }
  return x >>> 0;
}
function marketPermutation(n, key) {
  var out = [];
  for (var i = 0; i < n; i++) out.push(i);
  return out.sort(function (a, b) {
    return marketHash(key + '|' + a) - marketHash(key + '|' + b) || a - b;
  });
}
function marketDay(now) {
  var d = new Date(now);
  return { date: dateKey(now),
    dayNo: Math.round(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 86400000),
    startsAt: new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime(),
    endsAt: new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1).getTime() };
}
function marketRaw(dayNo) {
  if (marketCache.dayNo === dayNo && marketCache.board) return marketCache.board;
  function cyclePos(n) {
    return { cycle: Math.floor(dayNo / n), pos: ((dayNo % n) + n) % n };
  }
  var six = cyclePos(LOCATIONS.length);   // v16: chu kỳ 7 nơi
  var featuredLoc = marketPermutation(LOCATIONS.length,
    'cho-som|noi|' + six.cycle)[six.pos];
  var twelve = cyclePos(12), highByLoc = {};
  LOCATIONS.forEach(function (_, li) {
    var order = marketPermutation(12, 'cho-som|cao|' + li + '|' + twelve.cycle);
    highByLoc[li] = SPECIES[li * 12 + order[twelve.pos]].id;
  });
  /* Ba nơi có loài thấp: bỏ Ao Làng (nhà của người mới) và nơi chợ đông.
     Loài thấp quay trong 8 loài Thường/Khá của nơi; trùng loài được giá
     hôm nay thì lấy loài kế trong cùng hoán vị. */
  var lowLocs = LOCATIONS.map(function (_, li) { return li; })
    .filter(function (li) { return li !== 0 && li !== featuredLoc; })
    .sort(function (a, b) {
      return marketHash('cho-som|noi-thap|' + dayNo + '|' + a) -
        marketHash('cho-som|noi-thap|' + dayNo + '|' + b) || a - b;
    }).slice(0, MARKET.lowCount);
  var eight = cyclePos(8), lowByLoc = {};
  lowLocs.forEach(function (li) {
    var pool = SPECIES.filter(function (sp) {
      return sp.loc === li && sp.rarity <= 1;
    });
    var order = marketPermutation(pool.length,
      'cho-som|thap|' + li + '|' + eight.cycle);
    var sp = pool[order[eight.pos]];
    if (sp.id === highByLoc[li]) sp = pool[order[(eight.pos + 1) % pool.length]];
    lowByLoc[li] = sp.id;
  });
  var board = { featuredLoc: featuredLoc, highByLoc: highByLoc, lowByLoc: lowByLoc };
  marketCache = { dayNo: dayNo, board: board };
  return board;
}
function marketEntry(s, kind, spId, raw, beginner) {
  var sp = SPECIES_BY_ID[spId];
  var speciesBonus = kind === 'high' ? MARKET.speciesBonus : -MARKET.lowDiscount;
  var locationBonus = sp.loc === raw.featuredLoc ? MARKET.locationBonus : 0;
  var rawMul = 1 + speciesBonus + locationBonus;
  var protectedLow = kind === 'low' && beginner;
  var mul = protectedLow ? 1 : rawMul;
  return { kind: kind, sp: sp.id, species: sp, loc: sp.loc,
    location: LOCATIONS[sp.loc], unlocked: locUnlocked(s, sp.loc),
    speciesBonus: speciesBonus, locationBonus: locationBonus,
    rawMul: rawMul, mul: mul, percent: Math.round((mul - 1) * 100),
    protected: protectedLow,
    text: sp.name + ' (' + LOCATIONS[sp.loc].name + ') ' +
      (protectedLow ? 'giữ giá gốc cho người mới'
        : (mul >= 1 ? '+' : '') + Math.round((mul - 1) * 100) + '%') };
}
/* Bảng giá hôm nay cho UI. `high` đủ mọi nơi (mỗi nơi một loài), `low`
   đúng 3 loài; mỗi dòng có `unlocked` để UI chỉ hiện nơi đã mở trước,
   đừng bày nơi chưa mở như một việc phải chạy theo. Không có bảng ngày
   mai trong API là có chủ ý. */
function marketBoard(s, now) {
  var day = marketDay(marketNow(s, now)), raw = marketRaw(day.dayNo);
  var beginner = s.level < MARKET.protectBelowLevel;
  var high = LOCATIONS.map(function (_, li) {
    return marketEntry(s, 'high', raw.highByLoc[li], raw, beginner);
  });
  var low = Object.keys(raw.lowByLoc).map(Number)
    .sort(function (a, b) { return a - b; })
    .map(function (li) { return marketEntry(s, 'low', raw.lowByLoc[li], raw, beginner); });
  return { date: day.date, dayNo: day.dayNo, startsAt: day.startsAt,
    endsAt: day.endsAt, protected: beginner,
    protectBelowLevel: MARKET.protectBelowLevel,
    featuredLocation: { loc: raw.featuredLoc,
      location: LOCATIONS[raw.featuredLoc],
      unlocked: locUnlocked(s, raw.featuredLoc),
      bonus: MARKET.locationBonus, mul: 1 + MARKET.locationBonus,
      percent: Math.round(MARKET.locationBonus * 100),
      text: LOCATIONS[raw.featuredLoc].name + ' chợ đông +' +
        Math.round(MARKET.locationBonus * 100) + '%' },
    high: high, low: low, maxMul: MARKET.maxMul, minMul: MARKET.minMul,
    note: 'Giá chợ chỉ tính khi bán thẳng. Đơn, Khách Quý và kỷ lục giữ giá gốc.' };
}
/* Hệ số và giá của MỘT con cá cụ thể, đủ để hiện trước khi bấm bán:
   recordPrice = fish.price lúc câu (số vào sổ kỷ lục, không growth,
   không bonus mèo, không chợ); basePrice = giá gốc bán thẳng/đơn;
   price = xu thật sẽ nhận hôm nay. Cá Vàng/Cầu Vồng ăn bonus nhưng
   không bao giờ ăn phần giảm. Loài lạ (save sửa tay) trả null. */
function marketPriceInfo(s, f, now) {
  var sp = f && SPECIES_BY_ID[f.sp];
  if (!sp) return null;
  var day = marketDay(marketNow(s, now)), raw = marketRaw(day.dayNo);
  var isHigh = raw.highByLoc[sp.loc] === sp.id;
  var isLow = raw.lowByLoc[sp.loc] === sp.id;
  var speciesBonus = isHigh ? MARKET.speciesBonus
    : isLow ? -MARKET.lowDiscount : 0;
  var locationBonus = sp.loc === raw.featuredLoc ? MARKET.locationBonus : 0;
  var protections = [];
  if (isLow && s.level < MARKET.protectBelowLevel)
    protections.push('Người mới được giữ giá gốc');
  if (isLow && f.variant) protections.push('Cá biến thể không bị giảm giá');
  var appliedSpeciesBonus = protections.length ? 0 : speciesBonus;
  var rawMul = 1 + speciesBonus + locationBonus;
  var mul = clamp(1 + appliedSpeciesBonus + locationBonus,
    MARKET.minMul, MARKET.maxMul);
  var kind = isHigh ? 'high' : isLow ? 'low'
    : locationBonus ? 'location' : 'normal';
  var percent = Math.round((mul - 1) * 100);
  var base = baseSellPrice(s, f), price = Math.round(base * mul);
  var reasons = [];
  if (isHigh) reasons.push('Loài được giá hôm nay +20%');
  if (isLow && !protections.length) reasons.push('Chợ đang nhiều loài này -5%');
  if (locationBonus) reasons.push(LOCATIONS[sp.loc].name + ' chợ đông +5%');
  reasons = reasons.concat(protections);
  return { date: day.date, dayNo: day.dayNo, kind: kind,
    isHigh: isHigh, isLow: isLow, featured: !!locationBonus,
    sp: sp.id, species: sp, loc: sp.loc, location: LOCATIONS[sp.loc],
    speciesBonus: speciesBonus, appliedSpeciesBonus: appliedSpeciesBonus,
    locationBonus: locationBonus, rawMul: rawMul, mul: mul,
    percent: percent, protected: protections.length > 0,
    protections: protections, reasons: reasons,
    label: protections.length ? 'Giữ giá gốc'
      : percent > 0 ? 'Chợ sớm +' + percent + '%'
      : percent < 0 ? 'Chợ sớm ' + percent + '%' : 'Giá thường',
    recordPrice: f.price || 0, fishValue: fishValue(f),
    basePrice: base, price: price, delta: price - base };
}
function marketMul(s, f, now) {
  var info = marketPriceInfo(s, f, now);
  return info ? info.mul : 1;
}
/* Giá bán thẳng thật. `now` tùy chọn: app cũ không truyền thì lấy
   s.lastTick (app tick mỗi 20 giây), UI mới nên truyền Date.now() để
   đúng giây qua nửa đêm. Cùng một now thì giá hiện trước khi bán và xu
   nhận được là một. */
function sellPrice(s, f, now) {
  var info = marketPriceInfo(s, f, now);
  return info ? info.price : baseSellPrice(s, f);
}
/* Tổng một danh sách cá trước khi bán (giỏ hoặc bể): từng con kèm hệ
   số, tổng gốc, tổng chợ và chênh lệch. UI không tự cộng công thức. */
function marketSummary(s, fish, now) {
  var at = marketNow(s, now);
  var items = (fish || []).map(function (f, i) {
    return { index: i, fish: f, info: marketPriceInfo(s, f, at) };
  }).filter(function (x) { return !!x.info; });
  return { date: dateKey(at), items: items, n: items.length,
    baseTotal: items.reduce(function (a, x) { return a + x.info.basePrice; }, 0),
    total: items.reduce(function (a, x) { return a + x.info.price; }, 0),
    delta: items.reduce(function (a, x) { return a + x.info.delta; }, 0),
    bonusCount: items.filter(function (x) { return x.info.mul > 1; }).length,
    discountCount: items.filter(function (x) { return x.info.mul < 1; }).length };
}
function marketBasketSummary(s, now) { return marketSummary(s, s.basket, now); }

/* ---------- Giỏ cá ---------- */
function basketFull(s) { return s.basket.length >= basketCap(s.upgrades.basket); }
function addToBasket(s, fish) { if (basketFull(s)) return false; s.basket.push(fish); return true; }
function sellBasketAt(s, i, now) {
  if (!s.basket[i] || s.basket[i].monsterBaby) return 0;   // v13: thủy quái con không bán
  var p = sellPrice(s, s.basket[i], now); s.basket.splice(i, 1);
  addCoins(s, p); s.stats.sold++; bump(s, 'sell'); return p;
}
function sellAll(s, now) {
  var total = 0, at = marketNow(s, now);
  /* v13: thủy quái con (nếu lỡ nằm trong giỏ) ở lại, không bị bán cả giỏ nuốt */
  var sell = s.basket.filter(function (f) { return !f.monsterBaby; });
  var n = sell.length;
  sell.forEach(function(f){ total += sellPrice(s, f, at); });
  s.basket = s.basket.filter(function (f) { return f.monsterBaby; });
  if (n) { addCoins(s, total); s.stats.sold += n; bump(s, 'sell', n); }
  return { coins: total, n: n };
}
function releaseAt(s, i) {
  if (!s.basket[i] || s.basket[i].monsterBaby) return false;
  s.basket.splice(i, 1); addExp(s, 3); return true;   // thả cá được chút EXP tử tế
}
function toTank(s, i) {
  var f = s.basket[i];
  if (!f || s.tank.fish.length >= tankCap(s.tank.level)) return false;
  s.basket.splice(i, 1); s.tank.fish.push(f); return true;
}

/* ---------- Decor bể bật/tắt + góc chill (đợt 6 v8) ----------
   Trạng thái chỉ thêm s.tank.decorOff: danh sách món ĐÃ MUA nhưng đang
   cất. Save cũ không có trường này -> [] -> mọi món đang có vẫn hiện y
   hệt trước, kể cả save đủ 8 món cũ; không cần suy đoán món nào đang
   bày. Món cũ bày bao nhiêu cũng được (chúng nhỏ, ở các lớp khác nhau
   và bản cũ đã cho hiện cả 8), món lớn tối đa 3 cùng lúc theo hai bộ
   chủ đề art đợt 5 đã soi trên nền bể thật. Mua món lớn thứ tư thì món
   vào kho ở trạng thái cất chứ không bị từ chối hay tự tắt món khác.
   Điểm triển lãm và độ vui tính theo món ĐANG BÀY, nên chữ UI phải nói
   rõ tắt món là bể mất điểm của món đó. */
function decorOf(id) {
  return TANK_DECOR.filter(function (x) { return x.id === id; })[0] || null;
}
function cornerOf(id) {
  return CORNER.filter(function (x) { return x.id === id; })[0] || null;
}
function decorOffOf(s) {
  if (!Array.isArray(s.tank.decor)) s.tank.decor = [];
  if (!Array.isArray(s.tank.decorOff)) s.tank.decorOff = [];
  /* Bỏ id lạ, id trùng và món không sở hữu: save hỏng/sửa tay không làm
     món sắp mua tự bị cất, cũng không đếm khống điểm. */
  var seen = {};
  s.tank.decorOff = s.tank.decorOff.filter(function (id) {
    if (seen[id] || !decorOf(id) || s.tank.decor.indexOf(id) < 0) return false;
    seen[id] = 1; return true;
  });
  return s.tank.decorOff;
}
function displayedDecor(s) {
  var off = decorOffOf(s), chosen = {}, large = 0;
  /* Theo thứ tự sở hữu để save sửa tay có quá 3 món lớn vẫn ra một bể
     hợp lệ và ổn định; trả về theo thứ tự catalog cho art vẽ lớp cố định. */
  s.tank.decor.forEach(function (id) {
    var d = decorOf(id);
    if (!d || chosen[id] || off.indexOf(id) >= 0) return;
    if (d.large && large >= DECOR_LARGE_MAX) return;
    if (d.large) large++;
    chosen[id] = 1;
  });
  return TANK_DECOR.filter(function (d) { return chosen[d.id]; })
    .map(function (d) { return d.id; });
}
function decorInfo(s) {
  var shown = displayedDecor(s);
  var owned = TANK_DECOR.filter(function (d) { return s.tank.decor.indexOf(d.id) >= 0; })
    .map(function (d) { return d.id; });
  var itemScore = shown.reduce(function (a, id) { return a + decorOf(id).score; }, 0);
  var themes = Object.keys(DECOR_THEMES).map(function (id) {
    var t = DECOR_THEMES[id];
    var nShown = t.ids.filter(function (x) { return shown.indexOf(x) >= 0; }).length;
    return { id: id, name: t.name, ids: t.ids.slice(), bonus: t.bonus,
      owned: t.ids.filter(function (x) { return owned.indexOf(x) >= 0; }).length,
      shown: nShown, complete: nShown === t.ids.length };
  });
  var done = themes.filter(function (t) { return t.complete; })[0] || null;
  return { owned: owned, shown: shown,
    largeShown: shown.filter(function (id) { return decorOf(id).large; }).length,
    largeMax: DECOR_LARGE_MAX, itemScore: itemScore,
    theme: done ? done.id : '', themeName: done ? done.name : '',
    themeBonus: done ? done.bonus : 0,
    score: itemScore + (done ? done.bonus : 0), themes: themes };
}
function buyWhy(s, item, owned) {
  if (owned) return 'Đã sở hữu';
  if (s.level < (item.level || 1)) return 'Mở ở cấp ' + item.level;
  if (s.coins < item.price) return 'Chưa đủ xu';
  return '';
}
function tankDecorList(s) {
  var shown = displayedDecor(s);
  return TANK_DECOR.map(function (d) {
    var owned = s.tank.decor.indexOf(d.id) >= 0, why = buyWhy(s, d, owned);
    return { decor: d, id: d.id, name: d.name, price: d.price, level: d.level || 1,
      score: d.score, large: !!d.large, theme: d.theme || '',
      themeName: d.theme ? DECOR_THEMES[d.theme].name : '', art: d.art, desc: d.desc,
      owned: owned, shown: shown.indexOf(d.id) >= 0,
      locked: s.level < (d.level || 1), canBuy: !why, why: why };
  });
}
function cornerList(s) {
  return CORNER.map(function (d) {
    var owned = s.corner.indexOf(d.id) >= 0, why = buyWhy(s, d, owned);
    return { item: d, id: d.id, name: d.name, price: d.price, level: d.level,
      art: d.art, desc: d.desc, effect: d.effect, owned: owned,
      locked: s.level < d.level, canBuy: !why, why: why };
  });
}
function pageOf(items, page, perPage, fallback) {
  var n = Math.max(1, Math.floor(perPage) || fallback);
  var pages = Math.max(1, Math.ceil(items.length / n));
  var at = clamp(Math.floor(page) || 0, 0, pages - 1);
  return { items: items.slice(at * n, at * n + n), page: at, pages: pages,
    total: items.length, perPage: n };
}
/* Mặc định 8 thẻ/trang decor (lưới 2x4 hiện tại; v16 có 17 món nên
   tự thành ba trang) và 4 thẻ/trang góc chill như shop hiện tại.
   Nền bể là trang riêng của UI, không trộn vào các trang này. */
function tankDecorPage(s, page, perPage) {
  var out = pageOf(tankDecorList(s), page, perPage, 8), info = decorInfo(s);
  out.largeShown = info.largeShown; out.largeMax = info.largeMax;
  out.decorScore = info.score; out.theme = info.theme; out.themeName = info.themeName;
  return out;
}
function cornerPage(s, page, perPage) {
  var out = pageOf(cornerList(s), page, perPage, 4);
  out.effects = cornerEffects(s);
  return out;
}
function purchaseDecor(s, id) {
  var d = decorOf(id);
  if (!d) return { ok: false, why: 'Không có món trang trí này' };
  var why = buyWhy(s, d, s.tank.decor.indexOf(id) >= 0);
  if (why) return { ok: false, why: why, decor: d };
  var largeBefore = decorInfo(s).largeShown;
  s.coins -= d.price; s.tank.decor.push(id);
  var shown = true;
  if (d.large && largeBefore >= DECOR_LARGE_MAX) {
    decorOffOf(s).push(id); shown = false;      // mua được, cất trong kho
  }
  var info = decorInfo(s);
  return { ok: true, decor: d, shown: shown, price: d.price, coins: s.coins,
    largeShown: info.largeShown, largeMax: info.largeMax, decorScore: info.score };
}
function toggleDecor(s, id, want) {
  var d = decorOf(id);
  if (!d) return { ok: false, why: 'Không có món trang trí này' };
  if (s.tank.decor.indexOf(id) < 0)
    return { ok: false, why: 'Chưa sở hữu món này', decor: d };
  var info = decorInfo(s), shown = info.shown.indexOf(id) >= 0;
  var next = want === undefined ? !shown : !!want;
  if (next === shown)
    return { ok: true, changed: false, decor: d, id: id, shown: shown,
      largeShown: info.largeShown, largeMax: info.largeMax, decorScore: info.score };
  var off = decorOffOf(s);
  if (next) {
    if (d.large && info.largeShown >= DECOR_LARGE_MAX)
      return { ok: false, decor: d, id: id, shown: false,
        largeShown: info.largeShown, largeMax: info.largeMax,
        why: 'Bể chỉ bày ' + DECOR_LARGE_MAX + ' món lớn cùng lúc — tắt một món lớn trước nhé' };
    var at = off.indexOf(id);
    if (at >= 0) off.splice(at, 1);
  } else if (off.indexOf(id) < 0) off.push(id);
  info = decorInfo(s);
  return { ok: true, changed: true, decor: d, id: id,
    shown: info.shown.indexOf(id) >= 0, largeShown: info.largeShown,
    largeMax: info.largeMax, decorScore: info.score };
}
function cornerEffects(s) {
  var ids = CORNER.filter(function (d) { return s.corner.indexOf(d.id) >= 0; })
    .map(function (d) { return d.id; });
  var tea = ids.indexOf('beptra') >= 0, radio = ids.indexOf('daigo') >= 0;
  return { items: ids.length, ids: ids, teaStove: tea, radio: radio,
    catGiftCoinMul: Math.round((1 + ids.length * 0.10) * (tea ? 1.15 : 1) * 10000) / 10000,
    catGiftBond: tea ? 2 : 1, biteMul: radio ? 0.95 : 1 };
}
function purchaseCorner(s, id) {
  var d = cornerOf(id);
  if (!d) return { ok: false, why: 'Không có món góc chill này' };
  var why = buyWhy(s, d, s.corner.indexOf(id) >= 0);
  if (why) return { ok: false, why: why, item: d };
  s.coins -= d.price; s.corner.push(id);
  return { ok: true, item: d, price: d.price, coins: s.coins, effects: cornerEffects(s) };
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
function buyCorner(s, id) { return purchaseCorner(s, id).ok; }

/* ---------- Bể cá ---------- */
function tankHappy(s) {
  var gentle = s.tank.fish.filter(function(f){ return f.trait === 'hien'; }).length;
  return Math.round(clamp(s.tank.food * 0.38 + s.tank.clean * 0.38 +
    Math.min(24, displayedDecor(s).length * 4) + Math.min(6, gentle * 2), 0, 100));
}
function feedTank(s) {
  if (s.coins < 20 || s.tank.food > 92) return false;
  s.coins -= 20; s.tank.food = clamp(s.tank.food + 55, 0, 100); bump(s, 'feed'); return true;
}
function cleanTank(s) {
  if (s.tank.clean > 94) return false;
  s.tank.clean = 100; return true;
}
/* Thu nhập bể đợt 3 v8: 6.000 xu giá trị đầu sinh 0,18/giờ, phần vượt giữ
   0,05/giờ như cũ. Mô phỏng cho thấy nâng thẳng 0,05 -> 0,18 là phá kinh
   tế ở bể lớn (bể cuối game cá quý + gen: ~137.000 xu/giờ, 8 giờ ngoại
   tuyến ~1,1 triệu, gấp 2,6 lần tổng mọi món mua một lần), trong khi bể
   đầu game chỉ ~15 xu/giờ nên chẳng ai buồn chăm. Chia bậc thì bể nhỏ
   được x3,6, bể giữa ~x1,7, bể khủng gần như giữ nguyên — và không bể
   nào bị giảm thu nhập so với bản cũ. */
var TANK_INCOME_TIER = 6000;
/* Đợt 5: chia bậc đợt 3 vẫn để phần vượt sinh 0,05/giờ vô hạn. Bể được
   chọn lọc nhiều tuần (cá Huyền Thoại Vàng/Cầu Vồng lớn hết cỡ) có giá
   trị vài triệu xu, và trong mô phỏng 12 tuần bể chiếm 83-88% mọi xu
   kiếm được của người chơi thường/tối ưu (~446.000-598.000 xu/giờ) —
   câu cá thành việc phụ. Bậc mới giữ Y HỆT thu nhập tới 50.000 xu giá
   trị (bể nhỏ và giữa game không mất gì), sau đó giảm dần: 200.000 tiếp
   theo 0,012/giờ, phần còn lại 0,002/giờ. Bể khủng vẫn là nguồn thụ
   động mạnh nhất game, nhưng không còn nuốt vòng câu. */
var TANK_INCOME_TIERS = [
  { width: 6000, rate: 0.18 }, { width: 44000, rate: 0.05 },
  { width: 200000, rate: 0.012 }, { width: Infinity, rate: 0.002 }
];
function tankIncomePerHour(s) {
  var sum = 0;
  s.tank.fish.forEach(function (f) {
    var t = FISH_TRAITS[f.trait];               // gen v8: Khỏe/Lấp Lánh sinh xu hơn
    sum += fishValue(f) * (t ? t.incomeMul : 1);
  });
  var base = 0, left = sum;
  TANK_INCOME_TIERS.forEach(function (tier) {
    var part = Math.min(left, tier.width);
    base += part * tier.rate; left -= part;
  });
  return base * (0.5 + tankHappy(s) / 100);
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
/* Boolean như bản cũ cho app cũ; UI mới nên gọi purchaseDecor để biết
   món lớn vừa mua có được bày ngay hay đang cất vì bể đủ 3 món lớn. */
function buyDecor(s, id) { return purchaseDecor(s, id).ok; }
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
/* Điều kiện nhân giống THẬT của game, một chỗ duy nhất cho breed(),
   Kế hoạch bể (đợt 16) và Chuyện làng: hai cá cùng loài trong bể,
   còn một chỗ trống, vui >= 60, sạch >= 55, nghỉ 4 giờ sau mỗi lần.
   Không có tuổi, kích thước, giới tính hay ngưỡng no riêng — no chỉ
   ăn vào độ vui qua tankHappy, nên UI không được bịa thêm điều kiện. */
var BREED_NEED = { happy: 60, clean: 55, restMs: 4 * 3600 * 1000 };
function breedPairs(s) {
  /* Mọi cặp cùng loài trong bể, đúng thứ tự tự động cũ: bố mẹ là hai
     con giá trị cao nhất của loài, đời cao nhất đứng trước, hòa thì
     cặp giá trị cao hơn. Không đọc lựa chọn của người chơi ở đây. */
  var bySp = {};
  s.tank.fish.forEach(function (f) {
    if (f && SPECIES_BY_ID[f.sp]) (bySp[f.sp] = bySp[f.sp] || []).push(f);
  });
  return Object.keys(bySp).filter(function (id) { return bySp[id].length >= 2; })
    .map(function (id) {
      var parents = breedParents(s, id);
      var gen = Math.max(parents[0].gen || 0, parents[1].gen || 0);
      return { sp: id, species: SPECIES_BY_ID[id], parents: parents,
        count: bySp[id].length, generation: gen + 1,
        chances: babyVariantChances(parents),
        traits: parents.map(function (f) { return f.trait || ''; }).filter(Boolean),
        score: gen * 1e9 + fishValue(parents[0]) + fishValue(parents[1]) };
    }).sort(function (a, b) { return b.score - a.score; });
}
function breedPair(s) {
  /* Đợt 5: tự động chọn cặp đời cao nhất (xem breedPairs). Đợt 16:
     người chơi chọn một cặp trong Kế hoạch bể thì breed() và mọi chỗ
     xem trước tôn trọng đúng cặp đó chừng nào bể còn hai con cùng
     loài; v8of tự dọn lựa chọn khi cá rời bể nên không bao giờ kẹt. */
  var pairs = breedPairs(s), chosen = v8of(s).breedSpecies;
  if (chosen && pairs.some(function (x) { return x.sp === chosen; })) return chosen;
  return pairs.length ? pairs[0].sp : null;
}
function chooseBreedSpecies(s, id) {
  var v = v8of(s);
  if (!SPECIES_BY_ID[id])
    return { ok: false, why: 'Không có loài này trong bể', chosen: v.breedSpecies };
  if (!breedPairs(s).some(function (x) { return x.sp === id; }))
    return { ok: false, why: 'Cần hai cá cùng loài trong bể mới chọn cặp được',
      chosen: v.breedSpecies };
  var previous = v.breedSpecies;
  v.breedSpecies = id;
  return { ok: true, chosen: id, previous: previous, species: SPECIES_BY_ID[id] };
}
function clearBreedChoice(s) {
  var v = v8of(s), previous = v.breedSpecies;
  v.breedSpecies = '';
  return { ok: !!previous, chosen: '', previous: previous };
}
function breed(s, now, rng) {
  rng = rng || Math.random;
  if (now < s.tank.breedReady) return { ok:false, why:'Cá đang nghỉ, chờ thêm nhé' };
  if (s.tank.fish.length >= tankCap(s.tank.level)) return { ok:false, why:'Bể đầy rồi' };
  var spId = breedPair(s);
  if (!spId) return { ok:false, why:'Cần 2 cá cùng loài trong bể' };
  if (tankHappy(s) < BREED_NEED.happy || s.tank.clean < BREED_NEED.clean)
    return { ok:false, why:'Cá cần vui ≥60 và bể sạch ≥55' };
  var parents = breedParents(s, spId);
  var baby = makeBaby(s, SPECIES_BY_ID[spId], parents, rng);
  /* Cá con quý vào sổ biến thể ngay (không cộng số cá đã câu). */
  var rec = s.collection[spId];
  if (rec && baby.variant === 'vang') rec.vang = Math.max(1, rec.vang || 0);
  if (rec && baby.variant === 'cauvong') rec.cauvong = Math.max(1, rec.cauvong || 0);
  s.tank.fish.push(baby); s.tank.breedReady = now + BREED_NEED.restMs; s.stats.bred++;
  var records = v8of(s).records;
  records.maxGen = Math.max(records.maxGen || 0, baby.gen || 0);  // bán cá con không mất kỷ lục
  bump(s, 'breed');
  return { ok:true, fish: baby, parents: parents };
}
function sellTankAt(s, i, now) {
  if (!s.tank.fish[i] || s.tank.fish[i].monsterBaby) return 0;   // v13: con cưng, không bán
  var p = sellPrice(s, s.tank.fish[i], now); s.tank.fish.splice(i, 1);
  addCoins(s, p); s.stats.sold++; bump(s, 'sell'); return p;
}

/* ---------- Lưới bị động + thời gian trôi (trần 8 giờ) ---------- */
function netsOwned(s) { return 1 + s.upgrades.net; }
function netsPlaced(s) { return Object.keys(s.nets).length; }
function placeNet(s, locIndex, now, mode) {
  if (!locUnlocked(s, locIndex) || s.nets[locIndex] || netsPlaced(s) >= netsOwned(s)) return false;
  s.nets[locIndex] = { since: now, fish: [], mode: NET_MODES[mode] ? mode : 'thuong' };
  return true;
}
function removeNet(s, locIndex) { delete s.nets[locIndex]; }
var NET_MS = 12 * 60 * 1000, NET_CAP = 8;
/* Chế độ lưới (đợt 3 v8): đổi phân bố lấy tốc độ, giữ nguyên trần 8 giờ
   và sức chứa 8 con nên không thành máy in xu. Cá to đáng tiền hơn mỗi
   con và nuôi kỷ lục/bộ cá to, nhưng chậm hơn 4 phút mỗi con; cá đêm nhắm đúng
   loài đêm của nơi (ở Hồ Trăng loài nào cũng là cá đêm nên chế độ này
   không đổi phân bố, chỉ chậm hơn — UI nên gợi ý hai chế độ kia ở đó).
   v16: Hang Nước Ngầm không có cá đêm nên lưới cá đêm ở đó cũng chỉ
   chậm hơn, không khóa loài nào; lưới thường/cá to là lựa chọn đúng. */
var NET_MODES = {
  thuong: { name: 'Lưới Thường', ms: NET_MS,
    desc: 'Một cá mỗi 12 phút, đủ mọi loài' },
  to:     { name: 'Lưới Cá To', ms: 16 * 60 * 1000,
    desc: 'Một cá mỗi 16 phút, nhưng con nào cũng to hơn cỡ thường' },
  dem:    { name: 'Lưới Cá Đêm', ms: 16 * 60 * 1000,
    desc: 'Một cá mỗi 16 phút, loài cá đêm dễ vào lưới gấp 5' }
};
function netModeOf(net) { return (net && NET_MODES[net.mode]) ? net.mode : 'thuong'; }
function setNetMode(s, locIndex, mode, now) {
  var net = s.nets[locIndex];
  if (!net || !NET_MODES[mode]) return { ok: false, why: 'Chưa có lưới ở đây' };
  if (netModeOf(net) === mode) return { ok: true, mode: mode, changed: false };
  /* Chốt cá đã tích theo nhịp cũ trước khi đổi, rồi tính giờ từ đầu:
     không mất cá, cũng không đổi chế độ qua lại để ăn gian nhịp. */
  if (now) tick(s, now);
  net.mode = mode; net.since = now || s.lastTick;
  return { ok: true, mode: mode, changed: true };
}
function rollNetFish(s, locIndex, net, env, rng) {
  var mode = netModeOf(net);
  var sp = rollSpecies(s, locIndex, env, rng, 0,
    { nightMul: mode === 'dem' ? 5 : 0 });
  return makeFish(sp, rng, { big: mode === 'to' });
}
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
        f.growth = Math.min(1.5, before + hours * 0.02 * (0.5 + tankHappy(s) / 100) *
          (f.trait === 'lonnhanh' ? 1.6 : 1));
        if (f.growth > before) report.grew++;
      });
    }
    s.tank.food = clamp(s.tank.food - hours * 4.5, 0, 100);
    s.tank.clean = clamp(s.tank.clean - hours * (2 + s.tank.fish.length * 0.35), 0, 100);
    Object.keys(s.nets).forEach(function (k) {
      var net = s.nets[k], ms = NET_MODES[netModeOf(net)].ms;
      var n = Math.floor(Math.min(now - net.since, 8 * 3600 * 1000) / ms);
      if (n > 0) {
        net.since += n * ms;
        if (now - net.since > 8 * 3600 * 1000) net.since = now;
        for (var i = 0; i < n && net.fish.length < NET_CAP; i++) {
          net.fish.push(rollNetFish(s, +k, net, envAt(now), rng)); report.netFish++;
        }
      }
    });
  }
  s.lastTick = now;
  return report;
}
function collectNet(s, locIndex, now) {
  var net = s.nets[locIndex]; if (!net) return { n:0, left:0, coins:0 };
  var n = 0, coins = 0;
  while (net.fish.length) {
    var f = net.fish[0];
    recordCatch(s, f, null, { source: 'net' }); s.stats.netFish++;
    if (addToBasket(s, f)) n++;
    /* Giỏ đầy thì tự bán, không mất cá. Đây là lần bán người chơi không
       tự chọn nên chợ chỉ được cộng bonus, không bao giờ dưới giá gốc. */
    else { coins += Math.max(baseSellPrice(s, f), sellPrice(s, f, now));
      /* Đợt 17 QA: tự bán vẫn là một lần bán thật — sổ cá đã bán và
         nhiệm vụ bán cá phải đếm, như mọi đường bán khác. */
      s.stats.sold++; bump(s, 'sell'); }
    net.fish.shift();
  }
  if (coins) addCoins(s, coins);
  if (n || coins) bump(s, 'net');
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
/* Thưởng nhiệm vụ ngày nhân theo nơi cao nhất đã mở (đợt 3 v8). Bản cũ
   cố định 60-220 xu: ở Ao Làng cả 5 nhiệm vụ ~569 xu, đáng ~6 lượt câu,
   nhưng từ Sông Lớn (một lượt câu kỳ vọng ~487 xu) là tiền lẻ, ở Hồ Trăng
   (~1.388 xu/lượt đồ thường) thì vô nghĩa. Xu nhân đúng priceMul của nơi
   cao nhất nên tỉ lệ "cả ngày ~6 lượt câu" giữ nguyên suốt game; EXP nhân
   chậm hơn (1 + 0,6/nơi) vì expNeed tăng chậm hơn giá cá. Lấy nơi cao nhất
   ĐÃ MỞ chứ không phải nơi đang đứng, để quay về Ao câu chill không bị
   giảm thưởng. Mục tiêu đếm con/lần giữ nguyên; riêng "kiếm xu" phải nhân
   cùng hệ số, không thì xong trong một lượt câu. */
function questScale(s) {
  var open = unlockedLocs(s), hi = open[open.length - 1];
  return { loc: hi, coins: LOCATIONS[hi].priceMul, exp: 1 + hi * 0.6 };
}
function scaledQuest(s, q) {
  var sc = questScale(s), out = Object.assign({}, q);
  out.coins = Math.round(q.coins * sc.coins);
  out.exp = Math.round(q.exp * sc.exp);
  if (q.metric === 'coins') {
    out.target = Math.round(q.target * sc.coins);
    out.text = 'Kiếm ' + out.target + ' xu';
  }
  return out;
}
function questList(s) {
  return s.quests.ids.map(function (id) {
    var base = QUEST_POOL.filter(function(x){return x.id===id;})[0];
    var q = scaledQuest(s, base);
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
  if (key === 'reputation') return v8of(s).reputation;
  if (key === 'maxGen') return maxGenOf(s);
  if (key === 'bestCatchStreak') return v8of(s).records.streak.bestCatch;
  if (key === 'caveSpecies') return SPECIES.filter(function (sp) {
    return LOCATIONS[sp.loc].kind === 'cave' &&
      s.collection[sp.id] && s.collection[sp.id].n > 0;
  }).length;
  if (key === 'monstersCaught') return MONSTERS.filter(function (m) {
    var r = v13of(s).monsters[m.id]; return r && r.caught > 0;
  }).length;
  if (key === 'machLong') {
    var ml = v13of(s).monsters['mach-long']; return ml && ml.caught > 0 ? 1 : 0;
  }
  if (key === 'bestTankScore') {
    /* Điểm bể hiện tại là dữ liệu thật: ghi luôn vào kỷ lục để bán bớt
       cá sau đó không làm mất thành tựu/danh hiệu đã đạt. */
    s.stats.bestTankScore = Math.max(s.stats.bestTankScore || 0, tankScore(s).score);
    return s.stats.bestTankScore;
  }
  return s.stats[key] || 0;
}
function claimAch(s, id) {
  var a = ACHIEVEMENTS.filter(function(x){return x.id===id;})[0];
  if (!a || s.claimedAch.indexOf(id) >= 0 || achValue(s, a.key) < a.target) return false;
  s.claimedAch.push(id); addCoins(s, a.coins);
  if (a.shells) addShells(s, a.shells);          // thành tựu v8 đợt 4
  return true;
}

/* =====================================================================
   V8 — vòng chơi nối nhau (đợt 1-2, xem RESEARCH-V8.md):
   đơn hàng làng cho lý do câu có đích -> vỏ sò + uy tín -> xưởng chế đồ
   dùng vỏ sò để câu nhanh/hiếm/cá lạ hơn -> bộ sưu tầm + tuần lễ cho
   mục tiêu dài -> cá bể có gen để bể không chỉ là máy sinh xu.
   Không cá mới, không quảng cáo, không nạp tiền, không hết hạn phạt.
   Mọi hàm nhận now/rng tiêm vào được để test xác định.
   ===================================================================== */
function unlockedLocs(s) {
  var out = [];
  LOCATIONS.forEach(function (_, i) { if (locUnlocked(s, i)) out.push(i); });
  return out.length ? out : [0];
}
function addShells(s, n) { var v = v8of(s); v.shells = Math.max(0, v.shells + n); return v.shells; }
function expectedFishPrice(loc, rarity) {
  return 14 * LOCATIONS[loc].priceMul * RARITIES[rarity].priceMul * 1.28;
}

/* ---------- 1. Đơn hàng làng + uy tín ----------
   Đơn không hết hạn (game chill): để đó câu dần, hoặc đổi đơn giới hạn
   theo ngày. Cá giao lấy từ GIỎ, ưu tiên con rẻ nhất và giữ lại cá
   Vàng/Cầu Vồng trừ khi đơn đòi đúng biến thể đó. */
var REPUTATION = [
  { points: 0,   name: 'Người Lạ Bờ Ao' },
  { points: 10,  name: 'Khách Quen Chợ Sớm' },
  { points: 28,  name: 'Tay Câu Được Việc' },
  { points: 55,  name: 'Người Làng Tin Cậy' },
  { points: 95,  name: 'Chuyên Gia Cá Hiếm' },
  { points: 150, name: 'Huyền Thoại Quán Nước' }
];
function reputationInfo(s) {
  var v = v8of(s), level = 1;
  REPUTATION.forEach(function (r, i) { if (v.reputation >= r.points) level = i + 1; });
  var next = REPUTATION[level] || null;
  return {
    level: level, name: REPUTATION[level - 1].name, points: v.reputation,
    nextAt: next ? next.points : null, nextName: next ? next.name : '',
    slots: 3 + (level >= 4 ? 1 : 0),
    rerollsPerDay: 2 + (level >= 2 ? 1 : 0) + (level >= 5 ? 1 : 0),
    coinBonus: level >= 5 ? 0.10 : (level >= 3 ? 0.05 : 0),
    shellBonus: level >= 6 ? 1 : 0
  };
}
var ORDER_CLIENTS = ['Bác Ba quán nước', 'Cô Sáu chợ sớm', 'Anh Tư tiệm cá cảnh',
  'Bà Lan nấu canh chua', 'Chú Út cắm trại', 'Chị Mây chụp ảnh hồ',
  'Ông Hai sửa lưới', 'Bé Na sổ tay thiên nhiên'];
function makeOrder(s, rng) {
  var v = v8of(s), open = unlockedLocs(s), highest = open[open.length - 1];
  var r = rng();
  var loc = r < 0.45 ? highest
    : (r < 0.70 && open.indexOf(s.loc) >= 0) ? s.loc
    : open[Math.floor(rng() * open.length) % open.length];
  var kinds = ['species','species','species','species','species','rarity','rarity',
               'big','night','night'];
  /* v16: hang không có cá đêm — bỏ đơn cá đêm ở đó thay vì giao một
     đơn không bao giờ đủ cá. Nơi khác giữ nguyên bể chọn và thứ tự rng. */
  if (!SPECIES.some(function (sp) { return sp.loc === loc && sp.night; }))
    kinds = kinds.filter(function (k) { return k !== 'night'; });
  if (s.level >= 10) kinds.push('variant');          // đơn cá Vàng: hiếm, tùy chọn
  var kind = kinds[Math.floor(rng() * kinds.length) % kinds.length];
  var o = { id: 'o' + (++v.orderSeq), kind: kind, loc: loc, qty: 1, sp: '',
    minRarity: 0, ratio: 0, variant: '', premium: 1.45, flat: 0, shells: 3, rep: 1,
    exp: 30, estimate: 0,
    client: ORDER_CLIENTS[Math.floor(rng() * ORDER_CLIENTS.length) % ORDER_CLIENTS.length] };
  var base = 0;
  if (kind === 'species') {
    var cap = s.level < 3 ? 1 : s.level < 6 ? 2 : s.level < 15 ? 3 : 4;
    var pool = SPECIES.filter(function (sp) { return sp.loc === loc && sp.rarity <= cap; });
    var wts = pool.map(function (sp) { return [5, 3, 2, 1, 0.35][sp.rarity]; });
    var total = wts.reduce(function (a, b) { return a + b; }, 0), pick = rng() * total, sp = pool[0];
    for (var i = 0; i < pool.length; i++) { pick -= wts[i]; if (pick <= 0) { sp = pool[i]; break; } }
    o.sp = sp.id;
    o.qty = sp.rarity === 0 ? 2 : (sp.rarity === 1 && rng() < 0.5) ? 2 : 1;
    o.premium = 1.45 + sp.rarity * 0.07;
    o.shells = 1 + (o.qty - 1) + Math.floor(sp.rarity / 2);
    base = expectedFishPrice(loc, sp.rarity) * o.qty;
  } else if (kind === 'rarity') {
    o.minRarity = s.level >= 12 && rng() < 0.35 ? 3 : (s.level >= 5 && rng() < 0.6 ? 2 : 1);
    o.qty = o.minRarity === 1 ? 3 : o.minRarity === 2 ? 2 : 1;
    o.premium = 1.40; o.shells = 1 + o.minRarity;
    base = expectedFishPrice(loc, o.minRarity) * 1.5 * o.qty;
  } else if (kind === 'big') {
    o.ratio = 1.25; o.premium = 1.55; o.shells = 2;
    base = expectedFishPrice(loc, 1) * 1.3;
  } else if (kind === 'night') {
    o.qty = rng() < 0.5 ? 2 : 1; o.premium = 1.50; o.shells = 1 + o.qty;
    base = expectedFishPrice(loc, 2) * o.qty;
  } else {                                            // variant: 1 cá Vàng đúng nơi
    o.variant = 'vang'; o.premium = 1.30; o.shells = 6;
    base = expectedFishPrice(loc, 1) * 6;
  }
  if (v.weekly.featured === loc) o.shells += 1;       // tuần lễ kéo người chơi về 1 nơi
  o.flat = Math.round((20 + 10 * o.qty) * LOCATIONS[loc].priceMul);
  o.rep = o.shells >= 5 ? 3 : o.shells >= 3 ? 2 : 1;
  o.exp = 25 + loc * 10 + o.shells * 4;
  o.estimate = Math.round(base * o.premium + o.flat);
  return o;
}
function orderKey(o) { return [o.kind, o.loc, o.sp, o.minRarity].join('|'); }
function ensureOrders(s, now, rng) {
  rng = rng || Math.random;
  var v = v8of(s), key = dateKey(now);
  if (v.orderDate !== key) { v.orderDate = key; v.rerolls = 0; }
  v.orders = v.orders.filter(function (o) {
    return o && LOCATIONS[o.loc] && o.qty > 0 && (o.kind !== 'species' || SPECIES_BY_ID[o.sp]);
  });
  var slots = reputationInfo(s).slots, guard = 0;
  while (v.orders.length < slots && guard++ < 40) {
    var o = makeOrder(s, rng);
    var dup = v.orders.some(function (x) { return orderKey(x) === orderKey(o); });
    if (!dup || guard > 24) v.orders.push(o);          // hết cách tránh trùng thì nhận
  }
  return v.orders;
}
function matchesOrder(o, fish) {
  var sp = SPECIES_BY_ID[fish.sp];
  if (!sp || sp.loc !== o.loc) return false;
  if (o.kind === 'species') return fish.sp === o.sp;
  if (o.kind === 'rarity') return sp.rarity >= o.minRarity;
  if (o.kind === 'big') return fish.size >= sp.baseSize * o.ratio;
  if (o.kind === 'night') return !!sp.night;
  if (o.kind === 'variant') return fish.variant === o.variant;
  return false;
}
/* Chỉ số cá trong giỏ hợp đơn, xếp con nên giao trước lên đầu:
   cá thường trước biến thể, rẻ trước đắt (không âm thầm nuốt con cá quý). */
function orderCandidates(s, o) {
  var out = [];
  s.basket.forEach(function (f, i) { if (matchesOrder(o, f)) out.push(i); });
  return out.sort(function (a, b) {
    var fa = s.basket[a], fb = s.basket[b];
    var va = fa.variant && !o.variant ? 1 : 0, vb = fb.variant && !o.variant ? 1 : 0;
    return va - vb || baseSellPrice(s, fa) - baseSellPrice(s, fb);
  });
}
function orderProgress(s, o) {
  var have = orderCandidates(s, o).length;
  return { have: Math.min(have, o.qty), total: have, need: o.qty, ready: have >= o.qty };
}
function orderText(o) {
  var place = LOCATIONS[o.loc].name;
  if (o.kind === 'species')
    return o.qty + ' x ' + SPECIES_BY_ID[o.sp].name + ' (' + place + ')';
  if (o.kind === 'rarity')
    return o.qty + ' cá ' + RARITIES[o.minRarity].name + ' trở lên ở ' + place;
  if (o.kind === 'big')
    return '1 cá thật to ở ' + place + ' (dài hơn cỡ thường ' +
      Math.round((o.ratio - 1) * 100) + '%)';
  if (o.kind === 'night') return o.qty + ' cá đêm ở ' + place;
  return '1 cá Vàng ở ' + place;
}
function deliverOrder(s, id, now, rng) {
  var v = v8of(s);
  var o = v.orders.filter(function (x) { return x.id === id; })[0];
  if (!o) return { ok: false, why: 'Đơn này không còn nữa' };
  var cand = orderCandidates(s, o);
  if (cand.length < o.qty)
    return { ok: false, why: 'Chưa đủ cá cho đơn này', have: cand.length, need: o.qty };
  var repBefore = reputationInfo(s);
  var chosen = cand.slice(0, o.qty);
  var fish = chosen.map(function (i) { return s.basket[i]; });
  /* Giá gốc, không giá chợ đợt 11: đơn trả cùng một số mọi ngày. */
  var base = fish.reduce(function (a, f) { return a + baseSellPrice(s, f); }, 0);
  chosen.slice().sort(function (a, b) { return b - a; })
    .forEach(function (i) { s.basket.splice(i, 1); });
  var coins = Math.round(base * (o.premium + repBefore.coinBonus) + o.flat);
  var shells = o.shells + repBefore.shellBonus;
  v.orders = v.orders.filter(function (x) { return x.id !== id; });
  v.reputation += o.rep; addShells(s, shells); addCoins(s, coins);
  var ups = addExp(s, o.exp);
  s.stats.ordersDone = (s.stats.ordersDone || 0) + 1; bump(s, 'orders');
  ensureOrders(s, now || s.lastTick, rng);            // đơn mới vào chỗ trống ngay
  var repAfter = reputationInfo(s);
  return { ok: true, order: o, fish: fish, baseCoins: base, coins: coins,
    shells: shells, rep: o.rep, exp: o.exp, levelUps: ups,
    reputation: repAfter, repLevelUp: repAfter.level > repBefore.level };
}
function rerollOrder(s, id, now, rng) {
  var v = v8of(s);
  ensureOrders(s, now, rng);                          // qua ngày mới thì làm mới lượt đổi
  var limit = reputationInfo(s).rerollsPerDay;
  if (!v.orders.some(function (x) { return x.id === id; }))
    return { ok: false, why: 'Đơn này không còn nữa' };
  if (v.rerolls >= limit)
    return { ok: false, why: 'Hôm nay đổi đơn đủ rồi, mai đổi tiếp nhé', left: 0 };
  v.orders = v.orders.filter(function (x) { return x.id !== id; });
  v.rerolls++;
  ensureOrders(s, now, rng);
  return { ok: true, order: v.orders[v.orders.length - 1], left: limit - v.rerolls };
}

/* ---------- 2. Bộ sưu tầm ----------
   Đọc thẳng sổ collection (kể cả save cũ: loài/kỷ lục cũ tính đủ; biến thể
   chỉ bắt đầu ghi theo loài từ v8, cộng con đang nằm trong giỏ/bể/lưới
   lúc chuyển save — xem deserialize). */
var COLLECTION_SETS = [];
LOCATIONS.forEach(function (loc, li) {
  COLLECTION_SETS.push({ id: 'loc-' + loc.id, kind: 'species', loc: li,
    name: 'Trọn Bộ ' + loc.name, desc: 'Gặp đủ 12 loài ở ' + loc.name,
    species: SPECIES.filter(function (sp) { return sp.loc === li; })
      .map(function (sp) { return sp.id; }),
    coins: Math.round(400 * loc.priceMul), shells: 5 + li, exp: 80 + li * 40 });
});
[
  { id:'dem', kind:'species', name:'Ban Đêm Bờ Nước', desc:'Gặp mọi loài cá đêm',
    species: SPECIES.filter(function (sp) { return sp.night; }).map(function (sp) { return sp.id; }),
    coins:5000, shells:12, exp:250 },
  /* v16: ba bộ cũ dưới đây GIỮ NGUYÊN id/loài/thưởng của sáu nơi trên
     mặt đất — ai đã nhận không bị bộ tự mở lại thành chưa đủ, ai đủ mà
     chưa nhận không mất thưởng vì hang xuất hiện. Đích bảy nơi/84 loài
     là bộ mới riêng ở ngay sau. Bộ cá đêm không đổi vì cá hang không
     mang cờ cá đêm. */
  { id:'suthi', kind:'species', name:'Sáu Bóng Sử Thi', desc:'Gặp cá Sử Thi của 6 nơi trên mặt đất',
    species: SPECIES.filter(function (sp) { return sp.rarity === 3 && sp.loc < 6; }).map(function (sp) { return sp.id; }),
    coins:3500, shells:9, exp:200 },
  { id:'huyenthoai', kind:'species', name:'Sáu Huyền Thoại', desc:'Gặp cá Huyền Thoại của 6 nơi trên mặt đất',
    species: SPECIES.filter(function (sp) { return sp.rarity === 4 && sp.loc < 6; }).map(function (sp) { return sp.id; }),
    coins:15000, shells:18, exp:500 },
  { id:'tron72', kind:'species', name:'Bách Khoa Bờ Nước', desc:'Gặp đủ 72 loài trên mặt đất',
    species: SPECIES.filter(function (sp) { return sp.loc < 6; }).map(function (sp) { return sp.id; }),
    coins:20000, shells:25, exp:800 },
  { id:'suthi7', kind:'species', name:'Bảy Bóng Sử Thi', desc:'Gặp cá Sử Thi của cả 7 nơi',
    species: SPECIES.filter(function (sp) { return sp.rarity === 3; }).map(function (sp) { return sp.id; }),
    coins:20000, shells:14, exp:500 },
  { id:'huyenthoai7', kind:'species', name:'Bảy Huyền Thoại', desc:'Gặp cá Huyền Thoại của cả 7 nơi',
    species: SPECIES.filter(function (sp) { return sp.rarity === 4; }).map(function (sp) { return sp.id; }),
    coins:60000, shells:22, exp:1000 },
  { id:'tron84', kind:'species', name:'Bách Khoa Cả Mạch Nước', desc:'Gặp đủ 84 loài cá',
    species: SPECIES.map(function (sp) { return sp.id; }), coins:100000, shells:30, exp:1600 },
  { id:'vang6', kind:'golden', name:'Tủ Vàng Nhỏ', desc:'Câu cá Vàng của 6 loài khác nhau',
    target:6, coins:2500, shells:9, exp:200 },
  { id:'vang18', kind:'golden', name:'Tủ Vàng Lớn', desc:'Câu cá Vàng của 18 loài khác nhau',
    target:18, coins:10000, shells:18, exp:500 },
  { id:'cauvong3', kind:'rainbow', name:'Ba Dải Cầu Vồng', desc:'Câu cá Cầu Vồng của 3 loài khác nhau',
    target:3, coins:12000, shells:18, exp:500 },
  { id:'khung12', kind:'big', name:'Sổ Kỷ Lục', desc:'12 loài có kỷ lục dài hơn cỡ thường 35%',
    target:12, coins:2000, shells:8, exp:180 },
  { id:'khung36', kind:'big', name:'Phòng Kỷ Lục', desc:'36 loài có kỷ lục dài hơn cỡ thường 35%',
    target:36, coins:8000, shells:16, exp:450 },
  { id:'than12', kind:'mastery', name:'Bạn Cũ Bờ Nước', desc:'12 loài đã câu từ 10 con trở lên',
    target:12, coins:6000, shells:14, exp:350 }
].forEach(function (x) { COLLECTION_SETS.push(x); });
function setProgress(s, set) {
  if (typeof set === 'string')
    set = COLLECTION_SETS.filter(function (x) { return x.id === set; })[0];
  if (!set) return null;
  var missing = [], have = 0, target = set.target || 0;
  if (set.kind === 'species') {
    target = set.species.length;
    set.species.forEach(function (id) {
      if (s.collection[id] && s.collection[id].n > 0) have++; else missing.push(id);
    });
  } else {
    SPECIES.forEach(function (sp) {
      var c = s.collection[sp.id]; if (!c) return;
      if (set.kind === 'golden' && c.vang > 0) have++;
      else if (set.kind === 'rainbow' && c.cauvong > 0) have++;
      else if (set.kind === 'big' && c.best >= sp.baseSize * 1.35) have++;
      else if (set.kind === 'mastery' && c.n >= 10) have++;
    });
  }
  return { set: set, have: Math.min(have, target), total: have, target: target,
    missing: missing, done: have >= target,
    claimed: v8of(s).claimedSets.indexOf(set.id) >= 0 };
}
function collectionSets(s) {
  return COLLECTION_SETS.map(function (set) { return setProgress(s, set); });
}
function claimSet(s, id) {
  var p = setProgress(s, id);
  if (!p || !p.done || p.claimed) return { ok: false };
  v8of(s).claimedSets.push(id);
  addCoins(s, p.set.coins); addShells(s, p.set.shells);
  var ups = addExp(s, p.set.exp);
  s.stats.setsDone = (s.stats.setsDone || 0) + 1;
  return { ok: true, set: p.set, coins: p.set.coins, shells: p.set.shells,
    exp: p.set.exp, levelUps: ups };
}

/* ---------- 3. Xưởng vỏ sò ----------
   Vỏ sò chỉ kiếm trong game (đơn/bộ/tuần), chế đồ dùng một lần. Buff tự
   ăn vào biteDelay/rollCatch nên app chỉ cần nút Chế + nút Dùng. */
var CRAFTS = [
  { id:'thinh', name:'Thính Thơm', shells:3, buff:'swift', charges:10,
    desc:'10 lượt tới cá cắn nhanh hơn 35%' },
  { id:'bua', name:'Bùa Vỏ Sò', shells:6, buff:'rare', charges:10,
    desc:'10 con cá tới dễ ra cá hiếm và biến thể hơn' },
  { id:'cala', name:'Thính Cá Lạ', shells:9, buff:'missing', charges:8,
    desc:'8 con cá tới: loài chưa gặp dễ xuất hiện gấp 4' },
  { id:'phao', name:'Phao May Mắn', shells:5, buff:'treasure', charges:12,
    desc:'12 lượt tới kho báu gấp đôi, rác còn một nửa' },
  { id:'thucan', name:'Thức Ăn Ngon', shells:2,
    desc:'Bể cá no +70 và sạch +10, không tốn xu' },
  { id:'banhmeo', name:'Bánh Cá Cho Mochi', shells:3,
    desc:'Mochi thân thiết +3 ngay' },
  { id:'moiluoi', name:'Mồi Lưới Thơm', shells:7,
    desc:'Mỗi lưới đang đặt có thêm tối đa 2 cá ngay' }
];
function craftOf(id) { return CRAFTS.filter(function (x) { return x.id === id; })[0] || null; }
function craftItem(s, id) {
  var v = v8of(s), c = craftOf(id);
  if (!c) return { ok: false, why: 'Không có món này' };
  if (v.shells < c.shells)
    return { ok: false, why: 'Chưa đủ vỏ sò', need: c.shells, have: v.shells };
  v.shells -= c.shells; v.items[id] = (v.items[id] || 0) + 1;
  s.stats.crafted = (s.stats.crafted || 0) + 1; bump(s, 'craft');
  return { ok: true, item: c, have: v.items[id], shells: v.shells };
}
function useItem(s, id, now, rng) {
  rng = rng || Math.random; now = now || s.lastTick;
  var v = v8of(s), c = craftOf(id);
  if (!c || !(v.items[id] > 0)) return { ok: false, why: 'Chưa có món này, chế trước nhé' };
  var out = { ok: true, item: c };
  if (c.buff) {
    if (v.buffs[c.buff] + c.charges > 50)
      return { ok: false, why: 'Đang còn nhiều lượt, dùng bớt đã nhé' };
    v.buffs[c.buff] += c.charges; out.charges = v.buffs[c.buff];
  } else if (id === 'thucan') {
    if (s.tank.food > 92) return { ok: false, why: 'Bể đang no rồi' };
    s.tank.food = clamp(s.tank.food + 70, 0, 100);
    s.tank.clean = clamp(s.tank.clean + 10, 0, 100); bump(s, 'feed');
  } else if (id === 'banhmeo') {
    if (s.cat.bond >= 100) return { ok: false, why: 'Mochi đã thân hết mức rồi' };
    s.cat.bond = Math.min(100, s.cat.bond + 3); out.bond = s.cat.bond;
  } else if (id === 'moiluoi') {
    var keys = Object.keys(s.nets).filter(function (k) { return s.nets[k].fish.length < NET_CAP; });
    if (!keys.length) return { ok: false, why: 'Chưa có lưới nào còn chỗ' };
    out.fish = 0;
    keys.forEach(function (k) {
      for (var i = 0; i < 2 && s.nets[k].fish.length < NET_CAP; i++) {
        s.nets[k].fish.push(rollNetFish(s, +k, s.nets[k], envAt(now), rng));
        out.fish++;
      }
    });
  }
  v.items[id]--;
  out.have = v.items[id];
  return out;
}
function activeBuffs(s) {
  var b = v8of(s).buffs;
  return CRAFTS.filter(function (c) { return c.buff && b[c.buff] > 0; })
    .map(function (c) { return { item: c, buff: c.buff, charges: b[c.buff] }; });
}

/* ---------- 4. Tuần lễ bờ nước ----------
   Mỗi tuần (từ thứ Hai): 1 nơi được buff nhẹ + 1 loài của tuần + 3 mục
   tiêu (câu / làm ăn / chill). Sinh xác định theo khóa tuần + nơi đã mở
   lúc bắt đầu tuần, lưu nguyên trong save nên lên cấp giữa tuần không
   đổi mục tiêu. Không phạt nếu bỏ lỡ, tuần sau bộ mới. */
/* Mục tiêu tuần/mùa theo nơi cao nhất đã mở (đợt 5). Số cố định cũ (50 cá,
   4 đơn, 8 cá của mùa) là nhịp người mới; người chơi thường câu ~700 cá
   và giao ~70 đơn một tuần nên mọi mục tiêu xong 100% trong buổi đầu.
   Hệ số chỉ nhân mục tiêu khối lượng; mục tiêu trần ngày (manh mối, quà
   Mochi, triển lãm, vuốt mèo) giữ nguyên để không thành việc phải canh. */
function progressScale(s) {
  var open = unlockedLocs(s), hi = open[open.length - 1];
  /* v16: hang 3,5 (tuần 175 cá, mùa 28 cá của mùa) — nối nhịp cũ,
     không nhảy vọt vì giá cá đã nhân riêng vào thưởng. */
  return { loc: hi, volume: [1, 1.25, 1.6, 2, 2.5, 3, 3.5][hi] };
}
function weekKey(now) {
  var d = new Date(now);
  d.setHours(0, 0, 0, 0);
  d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
  return d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate();
}
function seededRng(seed) {
  var x = Math.abs(Math.floor(seed)) % 2147483647 || 12345;
  return function () { x = (x * 16807) % 2147483647; return x / 2147483647; };
}
function ensureWeekly(s, now) {
  var v = v8of(s), key = weekKey(now);
  if (v.weekly.key === key && v.weekly.goals.length) return false;
  var seed = 0;
  for (var i = 0; i < key.length; i++) seed = seed * 31 + key.charCodeAt(i);
  var rng = seededRng(seed), open = unlockedLocs(s), highest = open[open.length - 1];
  var featured = rng() < 0.5 ? highest : open[Math.floor(rng() * open.length) % open.length];
  var pool = SPECIES.filter(function (sp) {
    return sp.loc === featured && sp.rarity >= 1 && sp.rarity <= 3;
  });
  var sp = pool[Math.floor(rng() * pool.length) % pool.length];
  var pm = LOCATIONS[highest].priceMul;
  var vol = progressScale(s).volume;
  function goal(metric, target, text, shells) {
    return { id: 'w-' + metric, metric: metric, target: target, text: text,
      coins: Math.round(300 * pm * (1 + highest * 0.5)), shells: shells || 4,
      exp: Math.round(120 * (1 + highest * 0.6)) };
  }
  function scaled(metric, base, label, shells) {
    var target = Math.round(base * vol);
    return goal(metric, target, label.replace('{n}', target), shells);
  }
  /* Đợt 4: vẫn đúng 4 mục tiêu (loài của tuần + câu + làm ăn + chill)
     để UI cũ không vỡ, nhưng bể chọn có thêm manh mối / triển lãm /
     quà Mochi; đơn hàng vốn đã ở nhóm làm ăn. Mục tiêu có trần ngày
     đặt thấp hơn số ngày trong tuần: manh mối 1-2 (trần 1/ngày, người
     mới chỉ 1 vì cá manh mối toàn Hiếm trở lên), quà Mochi 3 ngày.
     Triển lãm chỉ vào bể chọn khi bể đã có từ 3 cá, không giao mục
     tiêu bể trống cho người vừa mở game. Đợt 5 nhân khối lượng theo
     progressScale; ở Ao Làng mọi con số y hệt trước. */
  var clueTarget = s.level < 3 ? 1 : 2;
  var core = [scaled('catch', 50, 'Câu {n} con cá'),
              scaled('cast', 65, 'Quăng cần {n} lần'),
              scaled('rare', 10, 'Câu {n} cá Hiếm trở lên'),
              goal('clue', clueTarget, 'Theo xong ' + clueTarget + ' manh mối cá quý')];
  var coinTarget = Math.round(3000 * pm * vol);
  var work = [scaled('orders', 4, 'Giao {n} đơn hàng làng'),
              scaled('sell', 35, 'Bán {n} con cá'),
              goal('coins', coinTarget, 'Kiếm ' + coinTarget + ' xu'),
              scaled('craft', 3, 'Chế {n} món ở xưởng vỏ sò')];
  var chill = [goal('pet', 10, 'Vuốt mèo Mochi 10 lần'),
               goal('feed', 4, 'Cho bể cá ăn 4 lần'),
               goal('tank', 4, 'Thu xu từ bể cá 4 lần'),
               goal('net', 4, 'Thu lưới 4 lần'),
               goal('catGift', 3, 'Nhận quà của Mochi 3 ngày')];
  if (s.tank.fish.length >= 3)
    chill.push(goal('exhibition', 1, 'Dự triển lãm bể tuần này'));
  function one(a) { return a[Math.floor(rng() * a.length) % a.length]; }
  var featuredGoal = goal('featuredFish', 1,
    'Câu ' + sp.name + ' ở ' + LOCATIONS[featured].name, 6);
  featuredGoal.coins = Math.round(400 * LOCATIONS[featured].priceMul);
  v.weekly = { key: key, featured: featured, species: sp.id, metrics: {}, claimed: [],
    goals: [featuredGoal, one(core), one(work), one(chill)] };
  /* Save chuyển lên giữa tuần có thể đã nhận triển lãm của đúng tuần
     này trước khi mục tiêu tồn tại; đó là dữ liệu thật trong save nên
     ghi nhận luôn, không bắt nuôi bể lên bậc nữa mới tính. */
  if (v.exhibition.week === key && v.exhibition.tier > 0)
    v.weekly.metrics.exhibition = 1;
  return true;
}
function weeklyList(s) {
  var w = v8of(s).weekly;
  return w.goals.map(function (g) {
    var n = w.metrics[g.metric] || 0;
    return { goal: g, progress: Math.min(n, g.target), total: n,
      done: n >= g.target, claimed: w.claimed.indexOf(g.id) >= 0 };
  });
}
function claimWeekly(s, id) {
  var w = v8of(s).weekly;
  var it = weeklyList(s).filter(function (x) { return x.goal.id === id; })[0];
  if (!it || !it.done || it.claimed) return { ok: false };
  w.claimed.push(id);
  addCoins(s, it.goal.coins); addShells(s, it.goal.shells);
  var ups = addExp(s, it.goal.exp);
  s.stats.weeklyDone = (s.stats.weeklyDone || 0) + 1;
  return { ok: true, goal: it.goal, coins: it.goal.coins, shells: it.goal.shells,
    exp: it.goal.exp, levelUps: ups };
}
/* Một cửa cho app: gọi lúc tải game và trong nhịp kiểm tra định kỳ,
   cạnh ensureQuests. Tuần trước, đơn sau (đơn ở nơi của tuần +1 vỏ sò). */
function ensureV8(s, now, rng) {
  var seasonChanged = ensureSeason(s, now);
  var changed = ensureWeekly(s, now);
  ensureOrders(s, now, rng);
  ensureClue(s, now, rng);
  ensureChallenge(s, now);
  ensureGuestRepeat(s, now);                    // đợt 8: đơn quý lặp lại nếu tới ngày
  var newLetters = ensureLetters(s, now);       // đợt 13: thư mốc, không popup
  return { weeklyChanged: changed, weekly: v8of(s).weekly, orders: v8of(s).orders,
    clue: v8of(s).clue, seasonChanged: seasonChanged, season: v8of(s).season,
    challenge: v8of(s).challenge, guests: v8of(s).guests,
    newLetters: newLetters,
    market: marketBoard(s, now) };   // đợt 11: tính từ ngày, không lưu save
}

/* ---------- 5. Gen cá bể ----------
   Cá con luôn có tính cách thật (ăn vào thu nhập/lớn/vui của bể), đời
   gen tăng dần, và thừa hưởng biến thể của bố mẹ với tỉ lệ rõ ràng.
   Cá câu ngoài tự nhiên không có trait/gen — save cũ không phải đổi. */
var FISH_TRAITS = {
  khoe:     { name: 'Khỏe', desc: 'Sinh xu bể +25%', incomeMul: 1.25 },
  laplanh:  { name: 'Lấp Lánh', desc: 'Sinh xu bể +40%', incomeMul: 1.40 },
  lonnhanh: { name: 'Lớn Nhanh', desc: 'Lớn nhanh gấp 1,6', incomeMul: 1 },
  hien:     { name: 'Hiền', desc: 'Cả bể vui +2', incomeMul: 1 }
};
function traitOf(fish) { return (fish && FISH_TRAITS[fish.trait]) || null; }
function breedParents(s, spId) {
  return s.tank.fish.filter(function (f) { return f.sp === spId; })
    .sort(function (a, b) { return fishValue(b) - fishValue(a); }).slice(0, 2);
}
function babyVariantChances(parents) {
  var rainbow = parents.some(function (f) { return f.variant === 'cauvong'; });
  var golden = parents.some(function (f) { return f.variant === 'vang'; });
  if (rainbow) return { cauvong: 0.06, vang: 0.18 };
  if (golden) return { cauvong: 0.005, vang: 0.15 };
  return { cauvong: 0.003, vang: 0.02 };
}
function breedPreview(s) {
  var spId = breedPair(s);
  if (!spId) return null;
  var parents = breedParents(s, spId);
  return { species: SPECIES_BY_ID[spId], parents: parents,
    generation: Math.max.apply(null, parents.map(function (f) { return f.gen || 0; })) + 1,
    chances: babyVariantChances(parents),
    traits: parents.map(function (f) { return f.trait || ''; }).filter(Boolean) };
}
function makeBaby(s, sp, parents, rng) {
  var ch = babyVariantChances(parents), r = rng();
  var variant = r < ch.cauvong ? 'cauvong' : r < ch.cauvong + ch.vang ? 'vang' : '';
  var baby = makeFish(sp, rng, { small: true, variant: variant });
  var inherited = parents.map(function (f) { return f.trait; })
    .filter(function (t) { return !!FISH_TRAITS[t]; });
  if (inherited.length && rng() < 0.55)
    baby.trait = inherited[Math.floor(rng() * inherited.length) % inherited.length];
  else {
    var t = rng();
    baby.trait = t < 0.10 ? 'laplanh' : t < 0.38 ? 'khoe' : t < 0.66 ? 'lonnhanh' : 'hien';
  }
  baby.gen = Math.max.apply(null, parents.map(function (f) { return f.gen || 0; })) + 1;
  baby.name = 'Bé Con';
  return baby;
}

/* =====================================================================
   V8 đợt 3 — quà của Mochi, manh mối cá quý, triển lãm bể
   (chế độ lưới ở mục lưới phía trên). Cùng luật: không cá mới, không
   hết hạn phạt, không tiền thật; mỗi hệ nối vào vòng vỏ sò sẵn có
   nhưng đều có trần ngày/tuần để không thành nguồn vỏ sò chính.
   ===================================================================== */

/* ---------- 6. Quà của Mochi ----------
   Mỗi ngày một món, bậc quà theo thân thiết; góc chill đã mua làm món
   xu hậu hơn (+10%/món) để góc chill có tác dụng thật mà không bắt buộc.
   Vỏ sò kỳ vọng dưới 1/ngày ở mọi bậc — đơn hàng vẫn là nguồn chính. */
var CAT_GIFT_BOND = [0, 20, 50, 80];
function catGiftTier(s) {
  var t = 0;
  CAT_GIFT_BOND.forEach(function (b, i) { if (s.cat.bond >= b) t = i; });
  return t;
}
function catGiftInfo(s, now) {
  var t = catGiftTier(s);
  return { ready: v8of(s).catGiftDate !== dateKey(now || s.lastTick),
    bond: s.cat.bond, tier: t,
    nextTierAt: t < 3 ? CAT_GIFT_BOND[t + 1] : null };
}
function claimCatGift(s, now, rng) {
  rng = rng || Math.random; now = now || s.lastTick;
  var v = v8of(s), key = dateKey(now);
  if (v.catGiftDate === key)
    return { ok: false, why: 'Hôm nay Mochi tặng rồi, mai lại có quà nhé' };
  v.catGiftDate = key;
  var t = catGiftTier(s), sc = questScale(s);
  var r = rng(), out = { ok: true, tier: t, kind: 'coins', coins: 0, shells: 0,
    bait: '', baitN: 0, item: '', exp: 0, text: '' };
  var coinRange = [[40, 80], [80, 150], [150, 260], [260, 420]][t];
  var baitId = ['com', 'tom', 'sau', 'gia'][t];
  var itemPool = [[], ['thucan'], ['thinh', 'thucan'], ['phao', 'bua', 'thinh']][t];
  var shellN = [1, 2, 3, 4][t];
  var coinP = [0.55, 0.40, 0.35, 0.30][t];
  if (r < coinP) {
    out.coins = Math.round((coinRange[0] + rng() * (coinRange[1] - coinRange[0])) *
      sc.coins * cornerEffects(s).catGiftCoinMul);
    out.text = 'Mochi tha về ' + out.coins + ' xu nhặt được bên bờ nước';
  } else if (r < coinP + 0.20) {
    out.kind = 'bait'; out.bait = baitId; out.baitN = t === 0 ? 6 : 8;
    s.baits[baitId] = (s.baits[baitId] || 0) + out.baitN;
    out.text = 'Mochi mang tới ' + out.baitN + ' ' +
      BAITS.filter(function (b) { return b.id === baitId; })[0].name;
  } else if (itemPool.length && r < coinP + 0.20 + [0, 0.20, 0.25, 0.30][t]) {
    out.kind = 'item';
    out.item = itemPool[Math.floor(rng() * itemPool.length) % itemPool.length];
    v.items[out.item] = (v.items[out.item] || 0) + 1;
    out.text = 'Mochi kiếm đâu ra một ' + craftOf(out.item).name;
  } else {
    out.kind = 'shells'; out.shells = shellN;
    out.text = 'Mochi xếp ' + shellN + ' vỏ sò đẹp trước giỏ cá';
  }
  out.exp = Math.round((15 + t * 15) * sc.exp);
  if (out.coins) addCoins(s, out.coins);
  if (out.shells) addShells(s, out.shells);
  out.levelUps = addExp(s, out.exp);
  var bond0 = s.cat.bond;
  s.cat.bond = Math.min(100, s.cat.bond + cornerEffects(s).catGiftBond);
  out.bondGain = s.cat.bond - bond0;
  out.bond = s.cat.bond;
  s.stats.catGifts = (s.stats.catGifts || 0) + 1; bump(s, 'catGift');
  return out;
}

/* ---------- 7. Manh mối cá quý ----------
   Một manh mối tại một thời điểm: một loài Hiếm trở lên ở nơi đã mở,
   kèm điều kiện giờ/thời tiết. Không hết hạn; đổi miễn phí 1 lần/ngày.
   Hoàn thành xong thì mai mới có manh mối mới: mô phỏng cho thấy với
   hệ số x3, trung vị chỉ 3-6 lượt câu đúng điều kiện là bắt được, nên
   cho nối chuỗi ngay sẽ biến manh mối thành máy farm vỏ sò, nuốt mất
   vòng đơn hàng. Một manh mối/ngày là nhịp đúng của nó.
   Điểm quan trọng: manh mối không chỉ là chữ — câu đúng nơi + đúng điều
   kiện thì loài đó dễ xuất hiện gấp 3 (rollCatch), nên đây là cách người
   chơi tự tác động vào may rủi, nhất là loài còn thiếu trong sổ. Điều
   kiện chỉ lấy loại quay lại thường xuyên trong ngày game 8 phút (đêm,
   mưa, chạng vạng, nhiều mây), không khóa sau trăng tròn/mưa cá hiếm. */
var CLUE_CONDITIONS = {
  dem:   { name: 'ban đêm', test: function (e) { return !!e.night; } },
  mua:   { name: 'lúc mưa', test: function (e) { return e.weather === 'mua'; } },
  chieu: { name: 'lúc trời chạng vạng', test: function (e) { return !!e.dusk; } },
  may:   { name: 'lúc nhiều mây', test: function (e) { return e.weather === 'may'; } }
};
function clueConditionMet(clue, env) {
  return !!(clue && env && CLUE_CONDITIONS[clue.condition] &&
    CLUE_CONDITIONS[clue.condition].test(env));
}
function makeClue(s, rng) {
  rng = rng || Math.random;
  var v = v8of(s), open = unlockedLocs(s), hi = open[open.length - 1];
  var loc = rng() < 0.45 ? hi : open[Math.floor(rng() * open.length) % open.length];
  var r = rng();
  var rarity = r < 0.58 ? 2 : r < 0.88 ? 3 : (s.level >= 8 ? 4 : 3);
  var pool = SPECIES.filter(function (sp) { return sp.loc === loc && sp.rarity === rarity; });
  var missing = pool.filter(function (sp) {
    return !(s.collection[sp.id] && s.collection[sp.id].n > 0);
  });
  if (missing.length && rng() < 0.75) pool = missing;   // ưu tiên loài còn thiếu
  var sp = pool[Math.floor(rng() * pool.length) % pool.length];
  /* v16: trong hang chỉ đêm hoặc mưa ngoài hang (nước dâng) là điều
     kiện có nghĩa; không giao manh mối chạng vạng/nhiều mây dưới núi. */
  var conds = LOCATIONS[loc].kind === 'cave' ? ['dem', 'mua']
    : ['dem', 'mua', 'chieu', 'may'];
  var condition = (sp.night && rng() < 0.55) ? 'dem'
    : conds[Math.floor(rng() * conds.length) % conds.length];
  /* Ngày 2 ủy quyền 60: mô phỏng 20.000 manh mối/cấp cho thấy ở cấp 1
     thưởng gốc trung vị 538 xu + 140 EXP (42,1% nhảy >=2 cấp chỉ từ
     thưởng, gần đủ Cần Sợi Thủy Tinh 600 xu) — nhảy qua mốc mua sắm/cấp
     đầu game. Cấp 1-2 kẹp xu còn một nửa, EXP trần 60/90; vỏ sò giữ
     nguyên. Từ cấp 3 thưởng gốc đã dưới một cấp nên không đụng. */
  var early = s.level < 3;
  return { id: 'c' + (++v.clueSeq), sp: sp.id, loc: loc, condition: condition,
    done: false,
    coins: Math.round(expectedFishPrice(loc, rarity) * [0, 0, 5, 4, 3][rarity] *
      (early ? 0.5 : 1)),
    shells: [0, 0, 5, 7, 10][rarity],
    exp: early ? Math.min(60 + loc * 30 + rarity * 40, s.level === 1 ? 60 : 90)
               : 60 + loc * 30 + rarity * 40 };
}
function ensureClue(s, now, rng) {
  var v = v8of(s), key = dateKey(now || s.lastTick);
  if (v.clueDate !== key) { v.clueDate = key; v.clueRerolls = 0; }
  if (!v.clue && v.clueDoneDate !== key) v.clue = makeClue(s, rng);
  return v.clue;                              // null = hôm nay đã xong manh mối
}
function clueText(clue) {
  return 'Nghe nói ' + SPECIES_BY_ID[clue.sp].name + ' hay xuất hiện ở ' +
    LOCATIONS[clue.loc].name + ' ' + CLUE_CONDITIONS[clue.condition].name;
}
function clueInfo(s, env) {
  var v = v8of(s);
  if (!v.clue) return { clue: null, waiting: true, done: false,
    text: 'Hôm nay đã theo xong manh mối, mai bờ nước lại có tin mới' };
  var sp = SPECIES_BY_ID[v.clue.sp];
  return { clue: v.clue, waiting: false, species: sp, loc: v.clue.loc,
    condition: v.clue.condition,
    conditionName: CLUE_CONDITIONS[v.clue.condition].name, text: clueText(v.clue),
    done: !!v.clue.done,
    conditionNow: env ? clueConditionMet(v.clue, env) : null,
    missing: !(s.collection[sp.id] && s.collection[sp.id].n > 0),
    rerollsLeft: Math.max(0, 1 - v.clueRerolls) };
}
function rerollClue(s, now, rng) {
  var v = v8of(s);
  ensureClue(s, now, rng);
  if (!v.clue) return { ok: false, why: 'Hôm nay đã xong manh mối rồi' };
  if (v.clue.done) return { ok: false, why: 'Nhận thưởng manh mối này trước đã' };
  if (v.clueRerolls >= 1)
    return { ok: false, why: 'Hôm nay đổi manh mối rồi, mai đổi tiếp nhé', left: 0 };
  v.clueRerolls++;
  v.clue = makeClue(s, rng);
  return { ok: true, clue: v.clue, left: 0 };
}
function claimClue(s, now, rng) {
  now = now || s.lastTick;
  var v = v8of(s);
  if (!v.clue || !v.clue.done) return { ok: false, why: 'Chưa bắt được cá trong manh mối' };
  var old = v.clue;
  addCoins(s, old.coins); addShells(s, old.shells);
  var ups = addExp(s, old.exp);
  s.stats.cluesDone = (s.stats.cluesDone || 0) + 1;
  v.clue = null; v.clueDoneDate = dateKey(now);   // mai có manh mối mới
  return { ok: true, clue: old, coins: old.coins, shells: old.shells, exp: old.exp,
    levelUps: ups, next: null };
}

/* ---------- 8. Triển lãm bể ----------
   Mỗi tuần chấm điểm bể theo cá thật đang nuôi: độ hiếm, cá to, biến
   thể, gen/tính cách, đa dạng loài/nơi, trang trí và độ vui. Nhận được
   bất cứ lúc nào trong tuần; trong cùng tuần bể lên bậc thì nhận tiếp
   phần chênh, nên không có cảnh phải canh ngày cuối tuần mới dám nhận.
   Không trừ điểm, không so với ai — chỉ là lý do chăm bể có chủ đích. */
var EXHIBITION_TIERS = [
  { score: 50,  name: 'Bể Xinh', coins: 150, shells: 3, exp: 60 },
  { score: 160, name: 'Bể Đẹp', coins: 320, shells: 5, exp: 120 },
  { score: 350, name: 'Bể Ấn Tượng', coins: 650, shells: 8, exp: 200 },
  { score: 650, name: 'Bể Huyền Thoại', coins: 1100, shells: 12, exp: 320 },
  /* Đợt 5: bể chọn lọc trong mô phỏng 12 tuần đạt 1.600+ điểm, bậc 650
     xong từ tuần đầu. Hai bậc trên cho bể có đích dài; bậc cũ giữ nguyên. */
  { score: 1000, name: 'Bể Ánh Trăng', coins: 1800, shells: 16, exp: 450 },
  { score: 1450, name: 'Bể Cả Bờ Nước Nhớ Tên', coins: 2600, shells: 20, exp: 600 }
];
function tankScore(s) {
  var parts = { fish: 0, variants: 0, traits: 0, diversity: 0, decor: 0, happy: 0 };
  var species = {}, locs = {};
  s.tank.fish.forEach(function (f) {
    /* v13: thủy quái con không phải loài trong sổ nhưng là con quý nhất bể */
    if (f.monsterBaby && MONSTER_BY_ID[f.monsterId]) {
      parts.fish += 45; species[f.sp] = 1; locs[MONSTER_BY_ID[f.monsterId].loc] = 1;
      return;
    }
    var sp = SPECIES_BY_ID[f.sp]; if (!sp) return;
    parts.fish += [2, 4, 8, 15, 30][sp.rarity] + (f.size >= sp.baseSize * 1.25 ? 4 : 0);
    if (f.variant === 'vang') parts.variants += 15;
    if (f.variant === 'cauvong') parts.variants += 40;
    if (FISH_TRAITS[f.trait]) parts.traits += 3;
    parts.traits += Math.min(5, f.gen || 0) * 2;
    species[f.sp] = 1; locs[sp.loc] = 1;
  });
  parts.diversity = Object.keys(species).length * 2 + Object.keys(locs).length * 6;
  /* Đợt 6: món cũ vẫn 5 điểm, món lớn 10-16, đủ một bộ chủ đề đang bày
     +12; món đang cất không tính. Nền mua thêm giữ nguyên 3/nền. */
  parts.decor = decorInfo(s).score + Math.max(0, s.tank.bgs.length - 1) * 3 +
    v13of(s).trophies.length * 18;              // v13: cúp thủy quái
  parts.happy = s.tank.fish.length ? Math.round(tankHappy(s) / 5) : 0;
  var total = Object.keys(parts).reduce(function (a, k) { return a + parts[k]; }, 0);
  return { score: total, parts: parts };
}
function exhibitionInfo(s, now) {
  var v = v8of(s), sc = tankScore(s), week = now ? weekKey(now) : v.exhibition.week;
  var tier = 0;
  EXHIBITION_TIERS.forEach(function (t, i) { if (sc.score >= t.score) tier = i + 1; });
  var claimed = v.exhibition.week === week ? v.exhibition.tier : 0;
  var pm = questScale(s).coins, reward = null;
  if (tier > claimed) {
    var a = EXHIBITION_TIERS[tier - 1];
    var b = claimed ? EXHIBITION_TIERS[claimed - 1] : { coins: 0, shells: 0, exp: 0 };
    reward = { coins: Math.round((a.coins - b.coins) * pm),
      shells: a.shells - b.shells, exp: a.exp - b.exp };
  }
  return { score: sc.score, parts: sc.parts, tier: tier,
    tierInfo: tier ? EXHIBITION_TIERS[tier - 1] : null,
    next: tier < EXHIBITION_TIERS.length ? EXHIBITION_TIERS[tier] : null,
    claimedTier: claimed, canClaim: tier > claimed, reward: reward, week: week };
}
function claimExhibition(s, now) {
  var info = exhibitionInfo(s, now || s.lastTick);
  if (!info.canClaim)
    return { ok: false, why: info.tier ? 'Tuần này nhận bậc này rồi, nuôi bể lên bậc nữa nhé'
      : 'Bể chưa đủ điểm triển lãm, thêm cá và trang trí nhé', info: info };
  var v = v8of(s);
  if (v.exhibition.week !== info.week) s.stats.exhibitions = (s.stats.exhibitions || 0) + 1;
  v.exhibition = { week: info.week, tier: info.tier };
  s.stats.bestTankScore = Math.max(s.stats.bestTankScore || 0, info.score);
  addCoins(s, info.reward.coins); addShells(s, info.reward.shells);
  var ups = addExp(s, info.reward.exp);
  bump(s, 'exhibition');
  return { ok: true, score: info.score, parts: info.parts, tier: info.tier,
    tierInfo: info.tierInfo, coins: info.reward.coins, shells: info.reward.shells,
    exp: info.reward.exp, levelUps: ups };
}

/* =====================================================================
   V8 đợt 4 — sổ kỷ lục dữ liệu thật, mùa mềm, danh hiệu tự chọn
   (metric tuần mới ở mục tuần lễ phía trên). Cùng luật cũ: không cá
   mới, không khóa nội dung theo mùa, không hết hạn phạt, không tiền
   thật, không prestige. Mùa chỉ là bonus nhẹ chồng lên vòng sẵn có.
   ===================================================================== */

/* ---------- 9. Sổ kỷ lục ----------
   Chỉ ghi dữ liệu thật, và nói rõ phần nào save cũ suy được:
   - Suy được chính xác từ collection: con dài nhất, con vượt cỡ thường
     nhất, cá/loài/con dài nhất theo từng nơi. Cân nặng là hàm xác định
     của chiều dài (kgOf) nên con nặng nhất cũng chính xác.
   - Chỉ biết một phần: con đắt nhất. Save cũ không giữ giá/biến thể của
     con đã bán, nên chỉ lấy con đắt nhất đang thật sự giữ (giỏ/bể/lưới,
     không tính cá con nhân giống) rồi ghi tiếp từ nay.
   - Không suy được nên bắt đầu từ đợt 4: chuỗi kéo cá, chuỗi cá Hiếm+,
     chuỗi ngày, lượt quăng theo nơi (tổng lượt quăng cũ vẫn giữ nguyên
     ở stats.casts), ngày bắt của kỷ lục cũ (`at: 0`, `derived: true`).
   Giá kỷ lục là fish.price lúc câu (trước bonus mèo và trước khi cá lớn
   trong bể) để một con cá không tự phá kỷ lục của chính nó khi nuôi. */
function recordEntry(fish, at, derived) {
  var sp = SPECIES_BY_ID[fish.sp];
  if (!sp) return null;
  return { sp: fish.sp, loc: sp.loc, size: fish.size, kg: fish.kg || kgOf(fish.size),
    price: fish.price || 0, variant: fish.variant || '',
    ratio: Math.round(fish.size / sp.baseSize * 100) / 100,
    at: at || 0, derived: !!derived };
}
function derivedEntry(spId, size) {
  return recordEntry({ sp: spId, size: size, kg: kgOf(size) }, 0, true);
}
function betterRecord(old, entry, field) {
  return (entry && (!old || entry[field] > old[field])) ? entry : old;
}
function heldFish(s) {
  var out = (s.basket || []).concat((s.tank && s.tank.fish) || []);
  Object.keys(s.nets || {}).forEach(function (k) {
    out = out.concat((s.nets[k] && s.nets[k].fish) || []);
  });
  return out.filter(function (f) { return f && SPECIES_BY_ID[f.sp]; });
}
function collectionRecords(s) {
  var out = { longest: null, heaviest: null, ratio: null };
  Object.keys(s.collection || {}).forEach(function (id) {
    var c = s.collection[id];
    if (!SPECIES_BY_ID[id] || !c || !(c.best > 0)) return;
    var e = derivedEntry(id, c.best);
    out.longest = betterRecord(out.longest, e, 'size');
    out.heaviest = betterRecord(out.heaviest, e, 'kg');
    out.ratio = betterRecord(out.ratio, e, 'ratio');
  });
  return out;
}
function heldPriciest(s) {
  var best = null;
  heldFish(s).forEach(function (f) {
    if (f.gen) return;                          // cá con nhân giống, không phải cá câu
    best = betterRecord(best, recordEntry(f, 0, true), 'price');
  });
  return best;
}
function seedRecords(s, v) {
  var r = v.records, derived = collectionRecords(s);
  r.seeded = true;
  r.longest = r.longest || derived.longest;
  r.heaviest = r.heaviest || derived.heaviest;
  r.ratio = r.ratio || derived.ratio;
  r.priciest = r.priciest || heldPriciest(s);
  ((s.tank && s.tank.fish) || []).forEach(function (f) {
    r.maxGen = Math.max(r.maxGen || 0, f.gen || 0);
  });
}
function dayNoOfKey(key) {
  var p = String(key).split('-').map(Number);
  return Math.round(Date.UTC(p[0], p[1] - 1, p[2]) / 86400000);
}
function noteCatchRecords(s, fish, now, source) {
  var r = v8of(s).records, e = recordEntry(fish, now, false);
  if (!e) return;
  r.longest = betterRecord(r.longest, e, 'size');
  r.heaviest = betterRecord(r.heaviest, e, 'kg');
  r.priciest = betterRecord(r.priciest, e, 'price');
  r.ratio = betterRecord(r.ratio, e, 'ratio');
  if (source === 'net') return;                 // lưới không nuôi chuỗi kéo cá
  var st = r.streak, sp = SPECIES_BY_ID[fish.sp];
  st.catch++; st.bestCatch = Math.max(st.bestCatch, st.catch);
  st.rare = sp.rarity >= 2 ? st.rare + 1 : 0;   // theo con bắt được, cá thoát không cắt
  st.bestRare = Math.max(st.bestRare, st.rare);
  var key = dateKey(now || s.lastTick);
  if (st.lastDay !== key) {
    st.day = (st.lastDay && dayNoOfKey(key) - dayNoOfKey(st.lastDay) === 1)
      ? st.day + 1 : 1;
    st.lastDay = key; st.bestDay = Math.max(st.bestDay, st.day);
  }
}
/* Cá thoát / đứt dây / cắn rồi chạy: app gọi hàm này ở đúng chỗ nó tăng
   stats.escaped/snapped, vì logic không tự biết người chơi vừa hụt.
   Chỉ chuỗi kéo cá về 0; kỷ lục cũ và chuỗi cá Hiếm+ giữ nguyên. */
function noteMiss(s, kind) {
  var st = v8of(s).records.streak;
  st.catch = 0;
  var ch = v8of(s).challenge;
  if (ch && ch.kind === 'streak' && !ch.done) ch.streak = 0;
  return { ok: true, kind: kind || 'escaped', streak: 0, bestCatch: st.bestCatch };
}
function maxGenOf(s) {
  var n = v8of(s).records.maxGen || 0;
  s.tank.fish.forEach(function (f) { n = Math.max(n, f.gen || 0); });
  return n;
}
function enrichEntry(e) {
  if (!e) return null;
  var sp = SPECIES_BY_ID[e.sp];
  if (!sp) return null;   /* đợt 18: kỷ lục loài lạ trong save hỏng */
  return Object.assign({}, e, { species: sp, location: LOCATIONS[sp.loc] });
}
function recordBook(s) {
  var v = v8of(s), r = v.records, derived = collectionRecords(s);
  /* Đối chiếu với collection/cá đang giữ mỗi lần đọc: save được sửa tay
     hay đường ghi nào khác cũng không làm sổ hiện số nhỏ hơn sự thật. */
  var locations = LOCATIONS.map(function (loc, li) {
    var catches = 0, species = 0, golden = 0, rainbow = 0, longest = null;
    SPECIES.filter(function (sp) { return sp.loc === li; }).forEach(function (sp) {
      var c = s.collection[sp.id]; if (!c) return;
      catches += c.n || 0;
      if (c.n > 0) species++;
      if (c.vang > 0) golden++;
      if (c.cauvong > 0) rainbow++;
      if (c.best > 0) longest = betterRecord(longest, derivedEntry(sp.id, c.best), 'size');
    });
    return { loc: li, location: loc, unlocked: locUnlocked(s, li), catches: catches,
      species: species, speciesTotal: 12, goldenSpecies: golden,
      rainbowSpecies: rainbow, casts: r.castsByLoc[li] || 0,
      longest: enrichEntry(longest) };
  });
  return {
    longest: enrichEntry(betterRecord(r.longest, derived.longest, 'size')),
    heaviest: enrichEntry(betterRecord(r.heaviest, derived.heaviest, 'kg')),
    priciest: enrichEntry(betterRecord(r.priciest, heldPriciest(s), 'price')),
    ratio: enrichEntry(betterRecord(r.ratio, derived.ratio, 'ratio')),
    streak: Object.assign({}, r.streak),
    casts: { total: s.stats.casts || 0,
      tracked: locations.reduce(function (a, x) { return a + x.casts; }, 0),
      byLoc: locations.map(function (x) { return x.casts; }) },
    catches: { total: s.stats.caught || 0, net: s.stats.netFish || 0,
      hand: Math.max(0, (s.stats.caught || 0) - (s.stats.netFish || 0)) },
    locations: locations, maxGen: maxGenOf(s),
    bestTankScore: achValue(s, 'bestTankScore'),
    species: achValue(s, 'species'), setsClaimed: v.claimedSets.length,
    ordersDone: s.stats.ordersDone || 0, cluesDone: s.stats.cluesDone || 0,
    weeklyDone: s.stats.weeklyDone || 0, seasonDone: s.stats.seasonDone || 0,
    catGifts: s.stats.catGifts || 0, exhibitions: s.stats.exhibitions || 0,
    golden: s.stats.golden || 0, rainbow: s.stats.rainbow || 0,
    legendary: s.stats.legendary || 0, playSeconds: s.playSeconds || 0
  };
}

/* ---------- 10. Mùa mềm theo tháng thật ----------
   Bốn mùa Việt Nam theo giờ địa phương của máy: Xuân tháng 2-4, Hạ
   5-7, Thu 8-10, Đông 11-1 (tháng 1 thuộc mùa Đông bắt đầu năm trước).
   Mỗi mùa có 2 nơi đẹp (+0,06 cá hiếm, cắn nhanh hơn 5%) và một loài
   sẵn có của từng nơi dễ xuất hiện gấp đôi trọng số — loài theo vị trí
   trong bảng nơi nên nơi nào đã mở cũng có loài của mùa, người mới ở Ao
   Làng không bị đứng ngoài, và không cần asset cá mới. Không loài nào
   bị khóa: mô phỏng cho thấy loài của mùa đi từ khoảng 6-8% lên 11-15%
   số cá, phần còn lại vẫn ra bình thường. Ba mục tiêu mỗi mùa, bỏ lỡ
   không phạt; thưởng xu/EXP tính theo nơi cao nhất lúc nhận nên mở nơi
   mới giữa mùa không làm mục tiêu thành tiền lẻ. v16: hang không là
   "nơi đẹp" của mùa nào (dưới núi không có mùa, và mùa không bao giờ
   bày nơi chưa mở), nhưng loài của mùa ở hang vẫn gấp đôi khi đã mở
   hang vì loài chọn theo vị trí trong bảng. */
var SEASONS = {
  xuan: { id: 'xuan', name: 'Mùa Xuân', months: [2, 3, 4], locs: [0, 1], fishIndex: 5,
    desc: 'Nước ấm dần, Ao Làng và Suối Trong rộn ràng nhất',
    goals: [
      { metric: 'seasonFish', target: 8, text: 'Câu 8 cá của mùa xuân', coins: 500, shells: 8, exp: 180 },
      { metric: 'clue', target: 4, text: 'Theo xong 4 manh mối cá quý', coins: 400, shells: 6, exp: 150 },
      { metric: 'catGift', target: 7, text: 'Nhận quà của Mochi 7 ngày', coins: 400, shells: 6, exp: 150 } ] },
  ha: { id: 'ha', name: 'Mùa Hạ', months: [5, 6, 7], locs: [2, 4], fishIndex: 8,
    desc: 'Sen nở và biển lặng, Hồ Sen với Bờ Biển đẹp nhất',
    goals: [
      { metric: 'seasonFish', target: 8, text: 'Câu 8 cá của mùa hạ', coins: 500, shells: 8, exp: 180 },
      { metric: 'rare', target: 25, text: 'Câu 25 cá Hiếm trở lên', coins: 400, shells: 6, exp: 150 },
      { metric: 'net', target: 8, text: 'Thu lưới 8 lần', coins: 400, shells: 6, exp: 150 } ] },
  thu: { id: 'thu', name: 'Mùa Thu', months: [8, 9, 10], locs: [1, 3], fishIndex: 7,
    desc: 'Nước trong và chậm, Suối Trong với Sông Lớn dễ câu nhất',
    goals: [
      { metric: 'seasonFish', target: 8, text: 'Câu 8 cá của mùa thu', coins: 500, shells: 8, exp: 180 },
      { metric: 'orders', target: 12, text: 'Giao 12 đơn hàng làng', coins: 400, shells: 6, exp: 150 },
      { metric: 'tank', target: 8, text: 'Thu xu từ bể cá 8 lần', coins: 400, shells: 6, exp: 150 } ] },
  dong: { id: 'dong', name: 'Mùa Đông', months: [11, 12, 1], locs: [3, 5], fishIndex: 9,
    desc: 'Đêm dài, cá đêm của Sông Lớn và Hồ Trăng hay lên mặt nước',
    goals: [
      { metric: 'seasonFish', target: 8, text: 'Câu 8 cá của mùa đông', coins: 500, shells: 8, exp: 180 },
      { metric: 'nightFish', target: 20, text: 'Câu 20 cá đêm', coins: 400, shells: 6, exp: 150 },
      { metric: 'feed', target: 6, text: 'Cho bể cá ăn 6 lần', coins: 400, shells: 6, exp: 150 } ] }
};
function seasonAt(now) {
  var d = new Date(now), m = d.getMonth() + 1;
  var id = m >= 2 && m <= 4 ? 'xuan' : m >= 5 && m <= 7 ? 'ha'
    : m >= 8 && m <= 10 ? 'thu' : 'dong';
  var year = d.getFullYear() - (m === 1 ? 1 : 0);
  return { id: id, year: year, key: year + '-' + id, season: SEASONS[id] };
}
function seasonBounds(id, year) {
  if (id === 'xuan') return [new Date(year, 1, 1).getTime(), new Date(year, 4, 1).getTime()];
  if (id === 'ha') return [new Date(year, 4, 1).getTime(), new Date(year, 7, 1).getTime()];
  if (id === 'thu') return [new Date(year, 7, 1).getTime(), new Date(year, 10, 1).getTime()];
  return [new Date(year, 10, 1).getTime(), new Date(year + 1, 1, 1).getTime()];
}
function seasonSpecies(id, locIndex) {
  var se = SEASONS[id]; if (!se) return null;
  return SPECIES.filter(function (sp) {
    return sp.loc === locIndex && sp.index === se.fishIndex;
  })[0] || null;
}
function ensureSeason(s, now) {
  var v = v8of(s), at = seasonAt(now || s.lastTick);
  if (v.season.key === at.key && v.season.goals.length) return false;
  /* Đợt 5: mục tiêu chốt theo tiến trình lúc mùa bắt đầu (người mới y hệt
     số cũ; mở Hồ Trăng thì 24 cá của mùa thay vì 8 cho cả ba tháng).
     Lên cấp giữa mùa không làm mục tiêu chạy trốn, đúng luật tuần lễ. */
  var vol = progressScale(s).volume;
  v.season = { key: at.key, id: at.id, claimed: [], metrics: {},
    goals: at.season.goals.map(function (g) {
      var target = Math.round(g.target * vol);
      return Object.assign({ id: 's-' + g.metric }, g,
        { target: target, text: g.text.replace(/\d+/, target) });
    }) };
  return true;
}
function seasonList(s) {
  var v = v8of(s), sc = questScale(s);
  return v.season.goals.map(function (g) {
    var n = v.season.metrics[g.metric] || 0;
    return { goal: g, progress: Math.min(n, g.target), total: n,
      done: n >= g.target, claimed: v.season.claimed.indexOf(g.id) >= 0,
      reward: { coins: Math.round(g.coins * sc.coins), shells: g.shells,
        exp: Math.round(g.exp * sc.exp) } };
  });
}
function claimSeason(s, id) {
  var it = seasonList(s).filter(function (x) { return x.goal.id === id; })[0];
  if (!it || !it.done || it.claimed) return { ok: false };
  v8of(s).season.claimed.push(id);
  addCoins(s, it.reward.coins); addShells(s, it.reward.shells);
  var ups = addExp(s, it.reward.exp);
  s.stats.seasonDone = (s.stats.seasonDone || 0) + 1;
  return { ok: true, goal: it.goal, coins: it.reward.coins, shells: it.reward.shells,
    exp: it.reward.exp, levelUps: ups };
}
function seasonInfo(s, now) {
  if (now) ensureSeason(s, now);
  var v = v8of(s), se = SEASONS[v.season.id];
  if (!se) return null;
  var year = Number(String(v.season.key).split('-')[0]);
  var bounds = seasonBounds(se.id, year);
  return { key: v.season.key, id: se.id, name: se.name, desc: se.desc,
    months: se.months.slice(), locs: se.locs.slice(),
    locations: se.locs.map(function (li) { return LOCATIONS[li]; }),
    species: LOCATIONS.map(function (_, li) {
      return { loc: li, unlocked: locUnlocked(s, li), species: seasonSpecies(se.id, li) };
    }),
    bonus: { rare: 0.06, biteMul: 0.95, speciesMul: 2 },
    startsAt: bounds[0], endsAt: bounds[1], goals: seasonList(s) };
}

/* ---------- 11. Danh hiệu tự chọn cho hệ v8 ----------
   Danh hiệu theo cấp giữ nguyên làm mặc định; các danh hiệu dưới đây mở
   theo dữ liệu thật của từng hệ và người chơi tự chọn cái hiện ra.
   Không danh hiệu nào cho chỉ số — chỉ là dấu mốc, tránh biến lựa chọn
   trang trí thành lựa chọn bắt buộc. */
var TITLES_V8 = [
  { id: 'lang', name: 'Tay Câu Cả Làng Nhờ', text: 'Giao 60 đơn hàng làng', key: 'ordersDone', target: 60 },
  { id: 'xoso', name: 'Thợ Xưởng Vỏ Sò', text: 'Chế 40 món ở xưởng vỏ sò', key: 'crafted', target: 40 },
  { id: 'tin', name: 'Người Nghe Tin Bờ Nước', text: 'Theo xong 20 manh mối cá quý', key: 'cluesDone', target: 20 },
  { id: 'mochi', name: 'Bạn Ruột Của Mochi', text: 'Thân thiết với Mochi đạt 80', key: 'bond', target: 80 },
  { id: 'be', name: 'Chủ Bể Ấn Tượng', text: 'Bể cá đạt 350 điểm triển lãm', key: 'bestTankScore', target: 350 },
  { id: 'so', name: 'Người Giữ Sổ Cá', text: 'Hoàn thành 10 bộ sưu tầm', key: 'setsDone', target: 10 },
  { id: 'gen', name: 'Người Nuôi Bốn Đời Cá', text: 'Nuôi được cá con đời thứ 4', key: 'maxGen', target: 4 },
  { id: 'tuan', name: 'Người Giữ Nhịp Tuần Lễ', text: 'Xong 24 mục tiêu tuần lễ', key: 'weeklyDone', target: 24 },
  { id: 'mua', name: 'Bạn Bờ Nước Quanh Năm', text: 'Xong 9 mục tiêu mùa', key: 'seasonDone', target: 9 },
  { id: 'khachquy', name: 'Người Khách Quý Tìm Tới', text: 'Xong đủ 8 đơn Sổ Khách Quý', key: 'guestsDone', target: 8 },
  { id: 'machngam', name: 'Người Giữ Sổ Mạch Ngầm', text: 'Gặp đủ 12 loài ở Hang Nước Ngầm', key: 'caveSpecies', target: 12 },
  { id: 'bayquai', name: 'Bạn Của Bảy Thủy Quái', text: 'Bắt được thủy quái của cả 7 nơi', key: 'monstersCaught', target: 7 }
];
function titleList(s) {
  var v = v8of(s);
  return TITLES_V8.map(function (t) {
    var n = achValue(s, t.key);
    return { title: t, progress: Math.min(n, t.target), total: n, target: t.target,
      earned: n >= t.target, selected: v.title === t.id };
  });
}
function selectedTitle(s) {
  var id = v8of(s).title;
  if (!id) return null;                         // đường thường của UI cũ, khỏi chấm điểm bể
  var it = titleList(s).filter(function (x) { return x.title.id === id; })[0];
  return (it && it.earned) ? it.title : null;
}
function selectTitle(s, id) {
  var v = v8of(s);
  if (!id) { v.title = ''; return { ok: true, title: null, name: levelTitle(s) }; }
  var it = titleList(s).filter(function (x) { return x.title.id === id; })[0];
  if (!it) return { ok: false, why: 'Không có danh hiệu này' };
  if (!it.earned) return { ok: false, why: 'Chưa mở danh hiệu này: ' + it.title.text };
  v.title = id;
  return { ok: true, title: it.title, name: it.title.name };
}

/* ---------- 12. Thử thách cá nhân mỗi ngày (đợt 5) ----------
   Một thẻ duy nhất cạnh nhiệm vụ ngày, xoay ba loại theo ngày và đặt đích
   từ kỷ lục THẬT của chính người chơi, có trần để không thành bài tập:
   - 'big': một con cá câu tay dài ít nhất 86% kỷ lục vượt-cỡ của mình
     (kẹp 1,18-1,38 cỡ thường; chưa có kỷ lục thì 1,22).
   - 'streak': chuỗi kéo cá không hụt bằng 45% chuỗi dài nhất từng có
     (kẹp 6-18). Chuỗi của thử thách đếm riêng từ lúc sinh, hụt cá qua
     noteMiss thì về 0 — chuỗi cũ đang dài sẵn không tặng khống.
   - 'rare': cá Hiếm trở lên câu tay, 3 con ở Ao Làng tới 15 ở hang (v16).
   Chỉ câu tay tính (lưới không làm hộ). Không hết hạn phạt: chưa xong thì
   mai thẻ mới, xong mà chưa nhận thì thẻ ở lại tới khi nhận. Thưởng nhỏ
   có trần ngày (3 vỏ sò) nên không thành nguồn vỏ sò thứ hai của đơn. */
function challengeText(ch) {
  if (!ch) return '';
  if (ch.kind === 'big')
    return 'Câu tay một con cá dài hơn cỡ thường ít nhất ' +
      Math.round((ch.target - 1) * 100) + '%';
  if (ch.kind === 'streak')
    return 'Kéo thành công ' + ch.target + ' con cá liên tiếp, không hụt con nào';
  return 'Câu tay ' + ch.target + ' cá Hiếm trở lên';
}
function ensureChallenge(s, now) {
  var v = v8of(s), key = dateKey(now || s.lastTick);
  if (v.challenge && (v.challenge.date === key ||
      (v.challenge.done && !v.challenge.claimed))) return v.challenge;
  var d = new Date(now || s.lastTick);
  var dayNo = Math.floor(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 86400000);
  var kind = ['big', 'streak', 'rare'][((dayNo % 3) + 3) % 3];
  var r = v.records, sc = questScale(s), target;
  if (kind === 'big') {
    var best = r.ratio && r.ratio.ratio;
    target = clamp(best ? Math.round(best * 0.86 * 100) / 100 : 1.22, 1.18, 1.38);
  } else if (kind === 'streak') {
    target = clamp(Math.round((r.streak.bestCatch || 0) * 0.45) || 6, 6, 18);
  } else {
    target = 3 + progressScale(s).loc * 2;
  }
  v.challenge = { date: key, kind: kind, target: target, progress: 0, streak: 0,
    done: false, claimed: false, coins: Math.round(180 * sc.coins), shells: 3,
    exp: Math.round(50 * sc.exp) };
  return v.challenge;
}
function noteChallengeCatch(s, fish) {
  var ch = v8of(s).challenge;
  if (!ch || ch.done || ch.claimed) return;
  var sp = SPECIES_BY_ID[fish.sp]; if (!sp) return;
  if (ch.kind === 'big')
    ch.progress = Math.max(ch.progress, Math.round(fish.size / sp.baseSize * 100) / 100);
  else if (ch.kind === 'streak') {
    ch.streak = (ch.streak || 0) + 1;
    ch.progress = Math.max(ch.progress, ch.streak);
  } else if (sp.rarity >= 2) ch.progress++;
  if (ch.progress >= ch.target) ch.done = true;
}
function challengeInfo(s, now) {
  if (now) ensureChallenge(s, now);
  var ch = v8of(s).challenge;
  if (!ch) return null;
  return { challenge: ch, kind: ch.kind, text: challengeText(ch),
    progress: ch.kind === 'big' ? ch.progress : Math.min(ch.progress, ch.target),
    target: ch.target, done: !!ch.done, claimed: !!ch.claimed,
    reward: { coins: ch.coins, shells: ch.shells, exp: ch.exp } };
}
function claimChallenge(s, now) {
  var v = v8of(s), ch = v.challenge;
  if (!ch || !ch.done || ch.claimed)
    return { ok: false, why: 'Thử thách hôm nay chưa xong' };
  ch.claimed = true;
  addCoins(s, ch.coins); addShells(s, ch.shells);
  var ups = addExp(s, ch.exp);
  s.stats.challengesDone = (s.stats.challengesDone || 0) + 1;
  bump(s, 'challenge');
  /* Thẻ của hôm qua nhận xong thì sinh thẻ hôm nay ngay, không mất một ngày. */
  var next = null;
  if (now && ch.date !== dateKey(now)) { v.challenge = null; next = ensureChallenge(s, now); }
  return { ok: true, challenge: ch, coins: ch.coins, shells: ch.shells,
    exp: ch.exp, levelUps: ups, next: next };
}

/* ---------- 13. Sổ Khách Quý — đơn huyền thoại góp từng phần (đợt 8) ----------
   Chọn hệ này thay vì lễ hội theo lịch (RESEARCH-V8.md mục 17): tuần lễ
   và mùa mềm đã giữ nhịp lịch, một lễ hội vài ngày nữa chỉ chồng thêm mục
   tiêu đếm số và tạo cảm giác sợ bỏ lỡ. Cái game còn thiếu là một cung
   chuyện có người, có đích gom nhiều hệ lại, và không hết hạn.

   Tám khách làng sẵn có, mỗi người một đơn quý viết tay mở theo cấp.
   Khác đơn thường ở ba điểm thật, không phải đổi tên:
   - GÓP TỪNG PHẦN: cá góp vào ô nào là cất vào sổ luôn, giỏ nhẹ đi, bán
     cả giỏ không nuốt mất con cá đang để dành, nghỉ bao lâu cũng còn đó.
   - Ô ĐA HỆ: ngoài cá trong giỏ còn ô "khoe cá bể" (xem cá con đời 1/2,
     KHÔNG lấy mất con cá cưng) và ô mốc thật (manh mối, lưới, bộ sưu tầm,
     điểm bể, thân thiết Mochi) tự xong khi đạt, không bắt làm lại.
   - GIÁ TRỊ CÁ ĐÃ GÓP ĐƯỢC GHI LẠI: lúc nhận thưởng trả 1,6 lần giá bán
     của đúng những con đã góp cộng khoản cố định, nên góp cá quý không
     bao giờ lỗ so với bán thẳng.

   Không ô nào đòi cá Cầu Vồng hay tổ hợp loài + biến thể + cỡ (đo thật:
   Cầu Vồng đồ cuối ~0,8%/lượt, tổ hợp là xổ số chứ không phải mục tiêu).
   Cá Vàng chỉ đòi đúng biến thể Vàng, không nuốt Cầu Vồng. Xong đủ 8 đơn
   thì khách quý còn ghé tiếp: một đơn sinh mới ba ô cá ở hai nơi khác
   nhau, để đó vô hạn, nhận xong hôm sau mới có đơn kế — đuôi dài có đích
   mà không thành máy cày vỏ sò trong một buổi. */
var GUEST_COMMISSIONS = [
  { id: 'quy-bac-ba', client: 'Bác Ba quán nước', portrait: 'v8/portraits/ong-ba',
    name: 'Bữa Sáng Quán Nước', level: 3,
    story: 'Bác Ba muốn đãi cả quán một bữa sáng cá đồng, nhờ gom dần, không vội.',
    flat: 500, shells: 8, exp: 150, items: { thinh: 1 },
    slots: [
      { id: 'tram', kind: 'fish', sp: 'ao4', qty: 3, text: '3 x Cá Trắm Cỏ (Ao Làng)' },
      { id: 'hoi', kind: 'fish', sp: 'suoi5', qty: 2, text: '2 x Cá Hồi Suối Nhỏ (Suối Trong)' },
      { id: 'to', kind: 'fish', loc: 0, ratio: 1.3, qty: 1,
        text: '1 cá thật to ở Ao Làng (dài hơn cỡ thường 30%)' },
      { id: 'don', kind: 'milestone', key: 'ordersDone', target: 5,
        text: 'Đã giao 5 đơn hàng làng' }
    ] },
  { id: 'quy-co-sau', client: 'Cô Sáu chợ sớm', portrait: 'v8/portraits/co-hai',
    name: 'Sạp Cá Ngày Chợ Phiên', level: 6,
    story: 'Chợ phiên sắp tới, Cô Sáu đặt trước một sạp cá đẹp của hồ sen và suối.',
    flat: 1200, shells: 10, exp: 220, items: { cala: 1 },
    slots: [
      { id: 'sen', kind: 'fish', sp: 'hosen6', qty: 2, text: '2 x Cá Chép Sen (Hồ Sen)' },
      { id: 'cauvong-suoi', kind: 'fish', sp: 'suoi8', qty: 2,
        text: '2 x Cá Hồi Cầu Vồng Suối (Suối Trong)' },
      { id: 'hiem', kind: 'fish', loc: 2, minRarity: 2, qty: 3,
        text: '3 cá Hiếm trở lên ở Hồ Sen' },
      { id: 'xuong', kind: 'milestone', key: 'crafted', target: 3,
        text: 'Đã chế 3 món ở xưởng vỏ sò' }
    ] },
  { id: 'quy-be-na', client: 'Bé Na sổ tay thiên nhiên', portrait: 'v8/portraits/be-sen',
    name: 'Trang Sổ Cá Đêm', level: 8,
    story: 'Bé Na còn thiếu một trang sổ về cá đêm, muốn nhìn tận mắt từng con.',
    flat: 2500, shells: 12, exp: 300, items: { bua: 1 },
    slots: [
      { id: 'mat-trang', kind: 'fish', sp: 'suoi9', qty: 2, text: '2 x Cá Mắt Trăng (Suối Trong)' },
      { id: 'u-linh', kind: 'fish', sp: 'hosen9', qty: 1, text: '1 x Cá U Linh Hồ Sen (Hồ Sen)' },
      { id: 'dem', kind: 'fish', loc: 2, night: true, qty: 3, text: '3 cá đêm ở Hồ Sen' },
      { id: 'manh-moi', kind: 'milestone', key: 'cluesDone', target: 3,
        text: 'Đã theo xong 3 manh mối cá quý' }
    ] },
  { id: 'quy-anh-tu', client: 'Anh Tư tiệm cá cảnh', portrait: 'v8/portraits/anh-tu',
    name: 'Bể Trưng Bày Của Tiệm', level: 10,
    story: 'Anh Tư dựng lại bể trưng bày, cần cá đẹp và muốn xem cá con nhà mình nuôi.',
    flat: 3000, shells: 14, exp: 380, items: { thucan: 2 },
    slots: [
      { id: 'koi', kind: 'fish', sp: 'hosen10', qty: 1, text: '1 x Cá Koi Hoa Sen (Hồ Sen)' },
      { id: 'vang', kind: 'fish', variant: 'vang', qty: 1, text: '1 cá Vàng ở bất kỳ nơi nào' },
      { id: 'ca-con', kind: 'tank', gen: 1, qty: 1,
        text: 'Khoe 1 cá con đời 1 trở lên trong bể (không mất cá)' },
      { id: 'bo', kind: 'milestone', key: 'setsDone', target: 4,
        text: 'Đã hoàn thành 4 bộ sưu tầm' }
    ] },
  { id: 'quy-chu-ut', client: 'Chú Út cắm trại', portrait: 'v8/portraits/chu-ut',
    name: 'Bữa Tối Bên Sông', level: 12,
    story: 'Chú Út rủ cả nhóm cắm trại ven sông, phần cá to giao hết cho cần thủ.',
    flat: 5000, shells: 14, exp: 460, items: { banhmeo: 1, thinh: 1 },
    slots: [
      { id: 'ho', kind: 'fish', sp: 'song8', qty: 2, text: '2 x Cá Hô Nhỏ (Sông Lớn)' },
      { id: 'tra', kind: 'fish', sp: 'song10', qty: 1, text: '1 x Cá Tra Dầu Khổng (Sông Lớn)' },
      { id: 'to', kind: 'fish', loc: 3, ratio: 1.35, qty: 2,
        text: '2 cá thật to ở Sông Lớn (dài hơn cỡ thường 35%)' },
      { id: 'mochi', kind: 'milestone', key: 'bond', target: 40,
        text: 'Thân thiết với Mochi đạt 40' }
    ] },
  { id: 'quy-ong-hai', client: 'Ông Hai sửa lưới', portrait: 'v8/portraits/ong-hai',
    name: 'Mẻ Lưới Cuối Mùa', level: 15,
    story: 'Ông Hai vá xong tấm lưới cũ, muốn một mẻ cá biển cho bữa cơm bến cảng.',
    flat: 9000, shells: 16, exp: 580, items: { moiluoi: 1 },
    slots: [
      { id: 'ngu', kind: 'fish', sp: 'bien6', qty: 3, text: '3 x Cá Ngừ Vây Vàng (Bờ Biển)' },
      { id: 'den-long', kind: 'fish', sp: 'bien9', qty: 1, text: '1 x Cá Đèn Lồng Biển (Bờ Biển)' },
      { id: 'su-thi', kind: 'fish', loc: 4, minRarity: 3, qty: 2,
        text: '2 cá Sử Thi trở lên ở Bờ Biển' },
      { id: 'luoi', kind: 'milestone', key: 'netFish', target: 40,
        text: 'Lưới đã mang về 40 con cá' }
    ] },
  { id: 'quy-chi-may', client: 'Chị Mây chụp ảnh hồ', portrait: 'v8/portraits/chi-may',
    name: 'Bộ Ảnh Ánh Trăng', level: 22,
    story: 'Chị Mây làm bộ ảnh cuối năm: cá biển, cá hồ trăng và một bể thật đẹp.',
    flat: 18000, shells: 20, exp: 800, items: { bua: 2 },
    keepsake: { name: 'Đèn Hoa Đăng Sen', art: 'v8/props/lotus-lantern' },
    slots: [
      { id: 'kiem', kind: 'fish', sp: 'bien10', qty: 1, text: '1 x Cá Kiếm Nhỏ (Bờ Biển)' },
      { id: 'mong-mo', kind: 'fish', sp: 'trang9', qty: 2, text: '2 x Cá Mộng Mơ (Hồ Trăng)' },
      { id: 'vang', kind: 'fish', loc: 5, variant: 'vang', qty: 1, text: '1 cá Vàng ở Hồ Trăng' },
      { id: 'be', kind: 'milestone', key: 'bestTankScore', target: 350,
        text: 'Bể cá từng đạt 350 điểm triển lãm' }
    ] },
  { id: 'quy-ba-lan', client: 'Bà Lan nấu canh chua', portrait: 'v8/portraits/ba-ngoai',
    name: 'Mâm Cơm Cả Bờ Nước', level: 22,
    story: 'Bà Lan nấu mâm cơm mời cả bờ nước. Đơn cuối của sổ, gom bao lâu cũng được.',
    flat: 30000, shells: 25, exp: 1200, items: { cala: 1, bua: 1 },
    keepsake: { name: 'Ngọc Trai Trăng', art: 'v8/props/moon-pearl' },
    slots: [
      { id: 'huyen-thoai', kind: 'fish', minRarity: 4, qty: 1,
        text: '1 cá Huyền Thoại ở bất kỳ nơi nào' },
      { id: 'ngan-ha', kind: 'fish', sp: 'trang10', qty: 1, text: '1 x Cá Ngân Hà (Hồ Trăng)' },
      { id: 'trang-khuyet', kind: 'fish', sp: 'trang8', qty: 2,
        text: '2 x Cá Trăng Khuyết (Hồ Trăng)' },
      { id: 'hai-doi', kind: 'tank', gen: 2, qty: 1,
        text: 'Khoe 1 cá con đời 2 trở lên trong bể (không mất cá)' }
    ] }
];
var GUEST_PREMIUM = 1.6, GUEST_REPEAT_PREMIUM = 1.5;
function guestProgressOf(s, id) {
  var g = v8of(s).guests;
  if (!g.progress[id] || typeof g.progress[id] !== 'object')
    g.progress[id] = { slots: {}, value: 0, claimed: false, claimedAt: 0 };
  var p = g.progress[id];
  if (!p.slots || typeof p.slots !== 'object') p.slots = {};
  p.value = Math.max(0, Math.floor(p.value) || 0);
  return p;
}
function guestFishMatches(slot, fish) {
  var sp = fish && SPECIES_BY_ID[fish.sp];
  if (!sp) return false;
  if (slot.sp && fish.sp !== slot.sp) return false;
  if (slot.loc !== undefined && sp.loc !== slot.loc) return false;
  if (slot.minRarity !== undefined && sp.rarity < slot.minRarity) return false;
  if (slot.ratio && fish.size < sp.baseSize * slot.ratio) return false;
  if (slot.variant && fish.variant !== slot.variant) return false;  // Vàng là đúng Vàng
  if (slot.night && !sp.night) return false;
  if (slot.gen !== undefined && (fish.gen || 0) < slot.gen) return false;
  if (slot.trait && fish.trait !== slot.trait) return false;
  return true;
}
/* Con sẽ được góp nếu bấm ngay: cá thường trước biến thể (trừ ô đòi đúng
   biến thể), rẻ trước đắt — cùng luật đơn thường, không âm thầm nuốt cá
   quý. UI hiện đúng con này trước khi người chơi bấm. */
function guestCandidate(s, slot) {
  var pool = slot.kind === 'tank' ? s.tank.fish : s.basket;
  var out = [];
  pool.forEach(function (f, i) { if (guestFishMatches(slot, f)) out.push(i); });
  out.sort(function (a, b) {
    var fa = pool[a], fb = pool[b];
    var va = fa.variant && !slot.variant ? 1 : 0, vb = fb.variant && !slot.variant ? 1 : 0;
    return va - vb || baseSellPrice(s, fa) - baseSellPrice(s, fb);
  });
  if (!out.length) return null;
  var f = pool[out[0]];
  /* Giá ghi vào sổ là giá gốc, không giá chợ đợt 11: góp ngày nào cũng
     cùng một số, không phải canh ngày cá được giá rồi nhân x1,50/x1,60. */
  return { index: out[0], fish: f, species: SPECIES_BY_ID[f.sp],
    value: baseSellPrice(s, f), total: out.length };
}
function guestSlotInfo(s, commission, slot) {
  var p = guestProgressOf(s, commission.id);
  var target = slot.kind === 'milestone' ? slot.target : (slot.qty || 1);
  var current = null, progress, done, candidate = null;
  if (slot.kind === 'milestone') {
    /* Mốc thật không bao giờ tụt (thống kê cộng dồn, điểm bể là kỷ lục,
       thân thiết không giảm) nên ô tự xong khi đạt, khỏi bắt bấm nhận. */
    current = achValue(s, slot.key);
    progress = Math.min(current, target); done = current >= target;
  } else {
    progress = Math.min(Math.floor(p.slots[slot.id]) || 0, target);
    done = progress >= target;
    if (!done) candidate = guestCandidate(s, slot);
  }
  return { slot: slot, id: slot.id, kind: slot.kind, text: slot.text,
    progress: progress, target: target, done: done, current: current,
    candidate: candidate, ready: !done && !!candidate,
    species: slot.sp ? SPECIES_BY_ID[slot.sp] : null,
    location: slot.loc !== undefined ? LOCATIONS[slot.loc]
      : (slot.sp ? LOCATIONS[SPECIES_BY_ID[slot.sp].loc] : null) };
}
function guestCommissionInfo(s, c) {
  var p = guestProgressOf(s, c.id);
  var slots = c.slots.map(function (slot) { return guestSlotInfo(s, c, slot); });
  var done = slots.every(function (x) { return x.done; });
  var premium = c.repeat ? GUEST_REPEAT_PREMIUM : GUEST_PREMIUM;
  return { commission: c, id: c.id, name: c.name, client: c.client,
    portrait: c.portrait, story: c.story, level: c.level || 1,
    locked: s.level < (c.level || 1),
    unlockText: s.level < (c.level || 1) ? 'Mở ở cấp ' + c.level : '',
    repeat: !!c.repeat, seq: c.seq || 0, slots: slots,
    doneSlots: slots.filter(function (x) { return x.done; }).length,
    done: done, claimed: !!p.claimed, claimedAt: p.claimedAt || 0,
    canClaim: done && !p.claimed && s.level >= (c.level || 1),
    keepsake: c.keepsake || null,
    reward: { flat: c.flat, premium: premium, depositedValue: p.value,
      coins: Math.round(p.value * premium + c.flat), shells: c.shells,
      exp: c.exp, items: c.items || {} } };
}
function guestsClaimedCount(s) {
  var g = v8of(s).guests;
  return GUEST_COMMISSIONS.filter(function (c) {
    return g.progress[c.id] && g.progress[c.id].claimed;
  }).length;
}
/* Đơn quý lặp lại: chỉ sau khi xong đủ 8 đơn viết sẵn. Sinh xác định theo
   số thứ tự (cộng muối khi đổi đơn), lưu nguyên trong save. Hai nơi khác
   nhau trong các nơi đã mở, ba ô cá, không ô Cầu Vồng, không hết hạn.
   Nhận xong thì sáng hôm sau mới có đơn kế: một đích đẹp mỗi ngày, không
   phải vòng cày vỏ sò nhanh hơn đơn thường. */
function makeGuestRepeat(s, seq, salt) {
  var open = unlockedLocs(s);
  var rng = seededRng(7919 * seq + 104729 * (salt || 0) + 13);
  var a = open[Math.floor(rng() * open.length) % open.length];
  var rest = open.filter(function (x) { return x !== a; });
  var b = rest.length ? rest[Math.floor(rng() * rest.length) % rest.length] : a;
  function pickSpecies(loc) {
    var pool = SPECIES.filter(function (sp) {
      return sp.loc === loc && sp.rarity >= 2 && sp.rarity <= 3;
    });
    return pool[Math.floor(rng() * pool.length) % pool.length];
  }
  var spA = pickSpecies(a), spB = pickSpecies(b);
  var special = [
    { id: 'dac-biet', kind: 'fish', loc: a, variant: 'vang', qty: 1,
      text: '1 cá Vàng ở ' + LOCATIONS[a].name },
    { id: 'dac-biet', kind: 'fish', loc: b, ratio: 1.35, qty: 2,
      text: '2 cá thật to ở ' + LOCATIONS[b].name + ' (dài hơn cỡ thường 35%)' },
    { id: 'dac-biet', kind: 'fish', loc: a, minRarity: 3, qty: 2,
      text: '2 cá Sử Thi trở lên ở ' + LOCATIONS[a].name }
  ][(seq + (salt || 0)) % 3];
  var guest = GUEST_COMMISSIONS[(seq - 1) % GUEST_COMMISSIONS.length];
  var hi = Math.max(a, b);
  return { id: 'quy-lap-' + seq, repeat: true, seq: seq, salt: salt || 0,
    client: guest.client, portrait: guest.portrait,
    name: 'Đơn Quý Của ' + guest.client.split(' ').slice(0, 2).join(' '),
    level: 1, story: 'Khách quý lại ghé bờ nước. Đơn này không hết hạn, gom dần cũng được.',
    flat: Math.round(600 * LOCATIONS[hi].priceMul), shells: 8,
    exp: 200 + hi * 80, items: {},
    slots: [
      { id: 'noi-a', kind: 'fish', sp: spA.id, qty: 2,
        text: '2 x ' + spA.name + ' (' + LOCATIONS[a].name + ')' },
      { id: 'noi-b', kind: 'fish', sp: spB.id, qty: 2,
        text: '2 x ' + spB.name + ' (' + LOCATIONS[b].name + ')' },
      special
    ] };
}
function ensureGuestRepeat(s, now) {
  var g = v8of(s).guests;
  now = now || s.lastTick;
  if (g.repeat) return g.repeat;
  if (guestsClaimedCount(s) < GUEST_COMMISSIONS.length) return null;
  if (g.repeatNotBefore && now < g.repeatNotBefore) return null;
  g.repeatSeq = (Math.floor(g.repeatSeq) || 0) + 1;
  g.repeat = makeGuestRepeat(s, g.repeatSeq, 0);
  g.repeatNotBefore = 0;
  return g.repeat;
}
function guestList(s, now) {
  if (now) ensureGuestRepeat(s, now);
  var out = GUEST_COMMISSIONS.map(function (c) { return guestCommissionInfo(s, c); });
  var repeat = v8of(s).guests.repeat;
  if (repeat) out.push(guestCommissionInfo(s, repeat));
  return out;
}
function guestInfo(s, id, now) {
  return guestList(s, now).filter(function (x) { return x.id === id; })[0] || null;
}
function guestKeepsakes(s) {
  return guestList(s).filter(function (x) { return x.claimed && x.keepsake; })
    .map(function (x) { return { id: x.id, client: x.client,
      name: x.keepsake.name, art: x.keepsake.art }; });
}
function guestBadge(s, now) {
  var list = guestList(s, now).filter(function (x) { return !x.locked && !x.claimed; });
  return { claimable: list.filter(function (x) { return x.canClaim; }).length,
    readySlots: list.reduce(function (n, x) {
      return n + x.slots.filter(function (y) { return y.ready; }).length;
    }, 0),
    open: list.length, claimed: guestsClaimedCount(s),
    total: GUEST_COMMISSIONS.length,
    repeatNotBefore: v8of(s).guests.repeatNotBefore || 0 };
}
/* Góp MỘT con vào ô cá, hoặc khoe cá bể một lần. Cá giỏ rời giỏ ngay và
   giá bán của nó được ghi vào sổ; cá bể ở nguyên trong bể. Ô mốc tự xong
   nên gọi vào đây chỉ trả trạng thái thật, không trừ gì. */
function submitGuestSlot(s, id, slotId) {
  var info = guestInfo(s, id);
  if (!info) return { ok: false, why: 'Không có đơn quý này' };
  if (info.locked) return { ok: false, why: info.unlockText, info: info };
  if (info.claimed) return { ok: false, why: 'Đơn quý này nhận thưởng rồi', info: info };
  var it = info.slots.filter(function (x) { return x.id === slotId; })[0];
  if (!it) return { ok: false, why: 'Không có ô này trong đơn', info: info };
  if (it.done) return { ok: true, changed: false, slot: it, info: info };
  if (it.kind === 'milestone')
    return { ok: false, why: 'Mốc này chưa đạt: ' + it.text, slot: it, info: info };
  if (!it.candidate)
    return { ok: false, slot: it, info: info,
      why: it.kind === 'tank' ? 'Trong bể chưa có cá hợp ô này'
        : 'Trong giỏ chưa có cá hợp ô này' };
  var p = guestProgressOf(s, id), fish = it.candidate.fish, value = 0;
  if (it.kind === 'fish') {
    value = it.candidate.value;
    s.basket.splice(it.candidate.index, 1);      // cất vào sổ, giỏ nhẹ đi
    p.value += value;
  }
  p.slots[slotId] = Math.min(it.target, (Math.floor(p.slots[slotId]) || 0) + 1);
  var after = guestInfo(s, id);
  return { ok: true, changed: true, fish: fish, species: it.candidate.species,
    value: value, depositedValue: p.value,
    slot: after.slots.filter(function (x) { return x.id === slotId; })[0],
    info: after, commissionDone: after.done };
}
function claimGuest(s, id, now) {
  now = now || s.lastTick;
  var info = guestInfo(s, id);
  if (!info) return { ok: false, why: 'Không có đơn quý này' };
  if (info.claimed) return { ok: false, why: 'Đơn quý này nhận thưởng rồi', info: info };
  if (!info.canClaim)
    return { ok: false, why: info.locked ? info.unlockText : 'Đơn quý chưa đủ các ô',
      info: info };
  var v = v8of(s), p = guestProgressOf(s, id), r = info.reward;
  p.claimed = true; p.claimedAt = now;
  addCoins(s, r.coins); addShells(s, r.shells);
  Object.keys(r.items).forEach(function (k) {
    if (craftOf(k)) v.items[k] = (v.items[k] || 0) + r.items[k];
  });
  var ups = addExp(s, r.exp);
  bump(s, 'guest');
  var next = null;
  if (info.repeat) {
    s.stats.guestRepeatsDone = (s.stats.guestRepeatsDone || 0) + 1;
    delete v.guests.progress[id];               // save không phình theo ngày
    v.guests.repeat = null;
    var d = new Date(now);
    v.guests.repeatNotBefore =
      new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1).getTime();
  } else {
    s.stats.guestsDone = guestsClaimedCount(s);
    next = ensureGuestRepeat(s, now);           // đơn thứ 8 xong là có đuôi dài ngay
  }
  return { ok: true, info: info, commission: info.commission, coins: r.coins,
    depositedValue: r.depositedValue, flat: r.flat, premium: r.premium,
    shells: r.shells, exp: r.exp, items: r.items, keepsake: info.keepsake,
    levelUps: ups, guestsDone: guestsClaimedCount(s),
    next: next ? guestCommissionInfo(s, next) : null };
}
/* Đổi đơn quý lặp lại chỉ khi chưa góp con nào: không ai mất cá đã cất
   vào sổ vì bấm nhầm, và không cần cơ chế trả cá. */
function rerollGuestRepeat(s) {
  var g = v8of(s).guests;
  if (!g.repeat) return { ok: false, why: 'Chưa có đơn quý mới nào' };
  var p = guestProgressOf(s, g.repeat.id);
  var started = Object.keys(p.slots).some(function (k) { return p.slots[k] > 0; });
  if (started || p.value > 0)
    return { ok: false, why: 'Đơn này đã góp cá rồi, gom nốt nhé',
      info: guestCommissionInfo(s, g.repeat) };
  g.repeat = makeGuestRepeat(s, g.repeat.seq, (g.repeat.salt || 0) + 1);
  return { ok: true, info: guestCommissionInfo(s, g.repeat) };
}

/* =====================================================================
   V8 đợt 13 — ĐỜI SỐNG LÀNG: chuyện hôm nay, trò Mochi, thư bờ nước

   Ba thứ gọn, cùng một hộp Chuyện làng, không hệ kinh tế mới:
   - Năm lời chào/gợi ý mỗi ngày từ chính tám khách làng sẵn có, mỗi
     người một chuyện: trời nước, Chợ Sớm, manh mối, bể cá, mùa. Chữ
     tính THẲNG từ trạng thái lúc hỏi (env/bảng giá/manh mối/bể/mùa)
     chứ không chốt lúc nửa đêm, nên mưa vừa tạnh hay bể vừa cho ăn là
     lời gợi ý đổi theo ngay, không bao giờ chỉ sai việc. Người nói
     xoay xác định theo ngày trong nhóm hợp chuyện, không trùng nhau
     trong cùng ngày. Mỗi thẻ có một việc thật để chạm (lịch/bảng
     chợ/đi câu/bể/mùa), không thẻ trang trí.
   - Trò bốn chiếc giỏ của Mochi, một ván mỗi ngày, không tốn gì và
     thua không mất gì. Thân thiết càng cao Mochi càng "lộ" nhiều:
     từ 20 nó gạt sẵn một giỏ trống, từ 80 được thêm một lượt đoán.
   - Thư bờ nước khi chạm mốc lớn thật. Thư chỉ nằm yên trong Chuyện làng
     chờ mở — không popup, không thưởng chồng lên thành tựu đã có.

   Không cá/nơi/tiền tệ mới, không hết hạn phạt: bỏ một ngày chỉ là
   hôm sau có chuyện và ván giỏ mới, thư đã tới thì ở đó mãi.
   ===================================================================== */
var VILLAGE_FOLK = [
  { name: 'Bác Ba quán nước', portrait: 'v8/portraits/ong-ba',
    greetings: ['Chào cháu, ghé quán làm ly nước đã.', 'Cần thủ tới rồi đấy.'] },
  { name: 'Cô Sáu chợ sớm', portrait: 'v8/portraits/co-hai',
    greetings: ['Chào cháu, sạp cá đây.', 'Chào cháu, nghe giá hôm nay chưa?'] },
  { name: 'Anh Tư tiệm cá cảnh', portrait: 'v8/portraits/anh-tu',
    greetings: ['Chào bạn, bể dạo này sao rồi?', 'Chào bạn, ghé tiệm chơi.'] },
  { name: 'Bà Lan nấu canh chua', portrait: 'v8/portraits/ba-ngoai',
    greetings: ['Chào cháu, ăn gì chưa?', 'Chào cháu, ngồi xuống đã.'] },
  { name: 'Chú Út cắm trại', portrait: 'v8/portraits/chu-ut',
    greetings: ['Chào cần thủ, bờ nước đẹp nhỉ.', 'Chào cháu, lều chú đằng kia.'] },
  { name: 'Chị Mây chụp ảnh hồ', portrait: 'v8/portraits/chi-may',
    greetings: ['Chào bạn, chị vừa đi một vòng hồ.', 'Chào bạn, máy ảnh sẵn sàng rồi.'] },
  { name: 'Ông Hai sửa lưới', portrait: 'v8/portraits/ong-hai',
    greetings: ['Chào cháu, lưới còn chắc chứ?', 'Chào cháu, nước hôm nay hiền.'] },
  { name: 'Bé Na sổ tay thiên nhiên', portrait: 'v8/portraits/be-sen',
    greetings: ['Chào cần thủ, sổ tay của em đây!', 'Chào cần thủ, em vừa ghi một dòng mới!'] }
];
function villageFolkOf(name) {
  return VILLAGE_FOLK.filter(function (f) { return f.name === name; })[0] || VILLAGE_FOLK[0];
}
/* Nhóm người hợp từng chuyện; thứ tự trong ngày lấy theo băm của
   (ngày + chuyện + người) nên cùng một ngày mở lại bao nhiêu lần cũng
   đúng năm người đó, hôm sau lại khác. Chuyện trước lấy người trước,
   chuyện sau bỏ người đã nói — năm thẻ không bao giờ trùng mặt. */
var VILLAGE_TOPICS = [
  { id: 'troi', label: 'TRỜI NƯỚC',
    folk: ['Ông Hai sửa lưới', 'Chú Út cắm trại', 'Chị Mây chụp ảnh hồ', 'Bác Ba quán nước'] },
  { id: 'cho', label: 'CHỢ SỚM',
    folk: ['Cô Sáu chợ sớm', 'Bà Lan nấu canh chua', 'Bác Ba quán nước'] },
  { id: 'manhmoi', label: 'MANH MỐI',
    folk: ['Bé Na sổ tay thiên nhiên', 'Chị Mây chụp ảnh hồ', 'Ông Hai sửa lưới'] },
  { id: 'be', label: 'BỂ CÁ',
    folk: ['Anh Tư tiệm cá cảnh', 'Bé Na sổ tay thiên nhiên', 'Bà Lan nấu canh chua'] },
  { id: 'mua', label: 'MÙA BỜ NƯỚC',
    folk: ['Chị Mây chụp ảnh hồ', 'Bà Lan nấu canh chua', 'Chú Út cắm trại', 'Bác Ba quán nước'] }
];
function villageSpeakers(date) {
  var used = {}, out = {};
  VILLAGE_TOPICS.forEach(function (t) {
    var order = t.folk.slice().sort(function (a, b) {
      return marketHash('lang|' + date + '|' + t.id + '|' + a) -
        marketHash('lang|' + date + '|' + t.id + '|' + b);
    });
    var name = order.filter(function (n) { return !used[n]; })[0] ||
      VILLAGE_FOLK.map(function (f) { return f.name; })
        .filter(function (n) { return !used[n]; })[0];
    used[name] = 1; out[t.id] = villageFolkOf(name);
  });
  return out;
}
/* Cá thường thật sự bán thẳng được: đúng luật biển GIỮ của giỏ (không
   biến thể, không Hiếm trở lên, không loài mới gặp một lần, không kỷ
   lục loài) để lời gợi ý chợ không bao giờ dụ bán con cá quý. */
function villageCommonFish(s, f) {
  var sp = f && SPECIES_BY_ID[f.sp], rec = sp && s.collection[f.sp];
  return !!(sp && !f.variant && sp.rarity <= 1 && rec && rec.n > 1 &&
    !(rec.best && f.size >= rec.best - 0.001));
}
function villageWeatherNote(s, e) {
  /* v16: đang ở hang thì chuyện trời phải nói đúng số trong hang:
     trăng/mây/đêm ngoài núi không cộng gì, chỉ mưa làm nước dâng. */
  if (LOCATIONS[s.loc] && LOCATIONS[s.loc].kind === 'cave') {
    var caveBonus = Math.round(envRareBonus(e, s.loc) * 100);
    if (e.weather === 'mua')
      return { text: 'Ngoài núi đang mưa, mạch nước trong hang dâng lên. Cá hiếm +' +
          caveBonus + '% ngay lúc này' +
          (e.night ? ' — đêm mưa thế này cũng là lúc Mạch Long ra nước xa.' : '.'),
        action: { kind: 'fish', label: 'Ra câu ngay' }, urgent: true };
    return { text: 'Trong Hang Nước Ngầm tối và lặng quanh năm; ngày, đêm hay trăng ngoài núi không đổi tỉ lệ cá. Mưa ngoài hang mới làm nước dâng.',
      action: { kind: 'calendar', label: 'Xem lịch bờ nước' }, urgent: false };
  }
  var bonus = Math.round(envRareBonus(e, s.loc) * 100);
  var phase = e.night ? 'ban đêm' : e.dusk ? 'trời chạng vạng' : 'ban ngày';
  var sky = e.weather === 'nang' && e.night ? 'Trời quang' : WEATHER_NAME[e.weather];
  if (e.event && EVENT_INFO[e.event])
    return { text: EVENT_INFO[e.event].name + ' ' + EVENT_INFO[e.event].desc +
        '. Cá hiếm đang +' + bonus + '% cả thảy, ra cần lúc này là đẹp.',
      action: { kind: 'fish', label: 'Ra câu ngay' }, urgent: true };
  var tail = bonus > 0
    ? 'Cá hiếm +' + bonus + '% ngay lúc này' +
      (e.night ? ', cá đêm cũng đã ra.' : e.dusk ? ', cá chạng vạng đang lên.' : '.')
    : e.dusk ? 'Trời yên, nhưng cá chạng vạng đang lên mặt nước.'
    : 'Trời yên, câu thong thả; mưa và đêm mới nhiều cá quý.';
  return { text: sky + ' lúc ' + phase + ' ở ' + LOCATIONS[s.loc].name + '. ' + tail,
    action: { kind: 'calendar', label: 'Xem lịch bờ nước' }, urgent: false };
}
function villageMarketNote(s, now) {
  var board = marketBoard(s, now);
  var bonus = marketSummary(s, s.basket, now).items.filter(function (x) {
    return x.info.delta > 0 && villageCommonFish(s, x.fish);
  });
  if (bonus.length) {
    var extra = bonus.reduce(function (a, x) { return a + x.info.delta; }, 0);
    return { text: 'Giỏ có ' + bonus.length + ' con cá thường đang được giá, bán thẳng hôm nay thêm ' +
        extra + ' xu. Đơn làng vẫn giữ giá gốc nhé.',
      action: { kind: 'market', label: 'Mở Chợ Sớm' }, urgent: true, board: board };
  }
  var here = board.high[s.loc], text = here.species.name + ' ở ' +
    LOCATIONS[s.loc].name + ' đang +' + here.percent + '% hôm nay.';
  if (board.featuredLocation.unlocked && board.featuredLocation.loc !== s.loc)
    text += ' ' + board.featuredLocation.location.name + ' chợ đông, mọi cá ở đó +5%.';
  else if (board.protected)
    text += ' Cấp dưới ' + board.protectBelowLevel + ' thì không con nào bị giảm giá.';
  else text += ' Bán thẳng mới tính giá chợ, đơn giữ giá gốc.';
  return { text: text, action: { kind: 'market', label: 'Mở Chợ Sớm' },
    urgent: false, board: board };
}
function villageClueNote(s, e) {
  var ci = clueInfo(s, e);
  if (!ci.clue)
    return { text: 'Manh mối hôm nay theo xong rồi. Mai bờ nước lại có tin cá quý mới.',
      action: { kind: 'quests', tab: 'ngay', label: 'Xem việc hôm nay' }, urgent: false };
  if (ci.done)
    return { text: 'Bắt được ' + ci.species.name + ' rồi còn gì! Qua nhận thưởng manh mối đi.',
      action: { kind: 'quests', tab: 'ngay', label: 'Nhận thưởng manh mối' }, urgent: true };
  if (ci.conditionNow)
    return { text: ci.species.name + ' ở ' + LOCATIONS[ci.loc].name +
        ' đang đúng lúc (' + ci.conditionName + ') — câu tay dễ ra gấp 3!',
      action: { kind: 'travel', loc: ci.loc, label: 'Đi theo manh mối' }, urgent: true };
  return { text: 'Nghe nói ' + ci.species.name + ' hay ra ở ' + LOCATIONS[ci.loc].name +
      ' ' + ci.conditionName + '. Chưa đúng lúc, cứ thong thả.',
    action: { kind: 'travel', loc: ci.loc, label: 'Tới nơi manh mối' }, urgent: false };
}
function villageTankNote(s, now) {
  var t = s.tank;
  if (!t.fish.length)
    return { text: s.basket.length
        ? 'Bể còn trống mà giỏ có ' + s.basket.length + ' con. Thả một con vào nuôi, bể tự sinh xu.'
        : 'Bể còn trống. Câu được con nào ưng ý thì thả vào nuôi, bể tự sinh xu.',
      action: { kind: s.basket.length ? 'basket' : 'fish',
        label: s.basket.length ? 'Mở giỏ cá' : 'Ra câu cá' }, urgent: false };
  if (t.food < 35)
    return { text: 'Bể đói rồi, thức ăn còn ' + Math.round(t.food) +
        '/100. Cho ăn thì cá vui và bể sinh xu tốt hơn.',
      action: { kind: 'tank', tab: 'be', label: 'Cho bể ăn' }, urgent: true };
  if (t.clean < 40)
    return { text: 'Nước bể hơi đục, sạch còn ' + Math.round(t.clean) +
        '/100. Vệ sinh một lượt là cá lại vui.',
      action: { kind: 'tank', tab: 'be', label: 'Vệ sinh bể' }, urgent: true };
  var ex = exhibitionInfo(s, now);
  if (ex.canClaim)
    return { text: 'Bể đạt ' + ex.score + ' điểm, lên bậc ' + ex.tierInfo.name +
        ' của triển lãm tuần này. Vào nhận thưởng đi.',
      action: { kind: 'tank', tab: 'trienlam', label: 'Nhận triển lãm' }, urgent: true };
  if (Math.floor(t.pending) >= 40)
    return { text: 'Bể đã sinh ' + Math.floor(t.pending) +
        ' xu đang chờ trong bể. Thu về túi thôi.',
      action: { kind: 'tank', tab: 'be', label: 'Thu xu trong bể' }, urgent: true };
  var pair = breedPair(s);
  if (pair && now >= (t.breedReady || 0) && t.fish.length < tankCap(t.level) &&
      tankHappy(s) >= BREED_NEED.happy && t.clean >= BREED_NEED.clean)
    return { text: 'Hai con ' + SPECIES_BY_ID[pair].name +
        ' trong bể đang hợp nhau, bể cũng đủ vui sạch. Nhân giống được rồi đấy.',
      action: { kind: 'tank', tab: 'be', label: 'Xem nhân giống' }, urgent: false };
  if (t.fish.length >= tankCap(t.level))
    return { text: 'Bể đầy ' + t.fish.length + '/' + tankCap(t.level) +
        ' con, vui ' + tankHappy(s) + '/100. Nâng bể hoặc chọn lọc cá quý hơn nhé.',
      action: { kind: 'tank', tab: 'be', label: 'Xem bể cá' }, urgent: false };
  return { text: 'Bể có ' + t.fish.length + ' con, vui ' + tankHappy(s) +
      '/100, sinh khoảng ' + Math.round(tankIncomePerHour(s)) + ' xu mỗi giờ. Yên ổn lắm.',
    action: { kind: 'tank', tab: 'be', label: 'Xem bể cá' }, urgent: false };
}
function villageSeasonNote(s, now) {
  var se = seasonInfo(s, now);
  if (!se) return { text: 'Bờ nước đang yên.', action: { kind: 'season', label: 'Xem mùa' },
    urgent: false };
  var mine = se.species[s.loc] && se.species[s.loc].species;
  var ready = se.goals.filter(function (g) { return g.done && !g.claimed; })[0];
  if (ready)
    return { text: se.name + ': mục tiêu "' + ready.goal.text +
        '" xong rồi, còn chờ nhận thưởng thôi.',
      action: { kind: 'season', label: 'Nhận mục tiêu mùa' }, urgent: true };
  var open = se.goals.filter(function (g) { return !g.claimed; })
    .sort(function (a, b) {
      return (a.goal.target - a.progress) - (b.goal.target - b.progress);
    })[0];
  var text = se.name + (mine ? ': ' + mine.name + ' ở ' + LOCATIONS[s.loc].name +
    ' dễ gặp gấp đôi.' : '.');
  text += open ? ' Gần nhất: ' + open.goal.text + ' (' + open.progress + '/' +
      open.goal.target + ').'
    : ' Mục tiêu mùa này xong hết rồi, cứ câu thong thả.';
  return { text: text, action: { kind: 'season', label: 'Xem mùa bờ nước' }, urgent: false };
}
/* Chuyện làng hôm nay: năm thẻ đúng thứ tự trời/chợ/manh mối/bể/mùa.
   `env` tiêm vào được (app truyền env() của nó để khớp cảnh đang vẽ);
   không truyền thì tính từ now. Manh mối và mùa được ensure trước để
   thẻ không bao giờ nói về dữ liệu của hôm qua. */
function villageDay(s, now, env) {
  now = typeof now === 'number' && isFinite(now) ? now : (s.lastTick || Date.now());
  var e = env || envAt(now), date = dateKey(now);
  ensureClue(s, now, Math.random); ensureSeason(s, now);
  var folk = villageSpeakers(date);
  var notes = { troi: villageWeatherNote(s, e), cho: villageMarketNote(s, now),
    manhmoi: villageClueNote(s, e), be: villageTankNote(s, now),
    mua: villageSeasonNote(s, now) };
  return { date: date, env: e,
    notes: VILLAGE_TOPICS.map(function (t) {
      var f = folk[t.id], n = notes[t.id];
      return { id: t.id, label: t.label, client: f.name, portrait: f.portrait,
        greeting: f.greetings[marketHash('lang|chao|' + date + '|' + f.name) %
          f.greetings.length],
        text: n.text, action: n.action, urgent: !!n.urgent };
    }) };
}

/* ---------- Trò bốn chiếc giỏ của Mochi ----------
   Mochi giấu một vỏ sò vào một trong bốn giỏ, chỗ giấu xác định theo
   ngày + ngày tạo save (mỗi người một chỗ, mở lại game không đổi).
   Không tốn xu, đoán sai hết lượt chỉ là Mochi tự mang vỏ sò ra khoe
   và vẫn +1 thân thiết vì đã chơi cùng nhau. Thưởng nhỏ có trần ngày:
   tối đa 2 vỏ sò, dưới một đơn làng, nên đơn vẫn là nguồn vỏ sò chính.
   Thân thiết ăn thật vào trò: 20+ Mochi gạt sẵn một giỏ trống (còn ba
   giỏ, hai lượt), 80+ thêm một lượt nữa là kiểu gì cũng tìm thấy. */
var CAT_GAME_BASKETS = 4;
var CAT_GAME_TIERS = [
  { bond: 0,  name: 'Mới quen', attempts: 2, hint: false, shells: 1, coins: 50,  exp: 15 },
  { bond: 20, name: 'Quen hơi', attempts: 2, hint: true,  shells: 1, coins: 80,  exp: 20 },
  { bond: 50, name: 'Bạn thân', attempts: 2, hint: true,  shells: 2, coins: 120, exp: 30 },
  { bond: 80, name: 'Bạn ruột', attempts: 3, hint: true,  shells: 2, coins: 180, exp: 40 }
];
function catGameTier(s) {
  var t = CAT_GAME_TIERS[0];
  CAT_GAME_TIERS.forEach(function (x) { if (s.cat.bond >= x.bond) t = x; });
  return t;
}
function catGameAnswer(s, date) {
  return marketHash('mochi-gio|' + date + '|' + (s.created || 0)) % CAT_GAME_BASKETS;
}
function catGameHint(s, date) {
  var answer = catGameAnswer(s, date), wrong = [];
  for (var i = 0; i < CAT_GAME_BASKETS; i++) if (i !== answer) wrong.push(i);
  return wrong[marketHash('mochi-gat|' + date + '|' + (s.created || 0)) % wrong.length];
}
function ensureCatGame(s, now) {
  var g = v8of(s).village.catGame, date = dateKey(now || s.lastTick);
  if (g.date !== date) { g.date = date; g.guesses = []; g.done = false; g.won = false; }
  return g;
}
function catGameReward(s) {
  var t = catGameTier(s), sc = questScale(s);
  return { shells: t.shells, coins: Math.round(t.coins * sc.coins),
    exp: Math.round(t.exp * sc.exp) };
}
function catGameInfo(s, now) {
  now = typeof now === 'number' && isFinite(now) ? now : (s.lastTick || Date.now());
  var g = ensureCatGame(s, now), t = catGameTier(s);
  var next = CAT_GAME_TIERS.filter(function (x) { return x.bond > s.cat.bond; })[0] || null;
  return { date: g.date, baskets: CAT_GAME_BASKETS, bond: s.cat.bond,
    tier: t, nextTier: next, attempts: t.attempts,
    guesses: g.guesses.slice(),
    left: g.done ? 0 : Math.max(0, t.attempts - g.guesses.length),
    hint: t.hint ? catGameHint(s, g.date) : -1,
    done: g.done, won: g.won,
    answer: g.done ? catGameAnswer(s, g.date) : null,
    reward: catGameReward(s),
    games: s.stats.catGames || 0, wins: s.stats.catGameWins || 0 };
}
function guessCatGame(s, index, now) {
  now = typeof now === 'number' && isFinite(now) ? now : (s.lastTick || Date.now());
  var info = catGameInfo(s, now), g = v8of(s).village.catGame;
  if (g.done) return { ok: false, why: 'Hôm nay chơi với Mochi rồi, mai lại có ván mới', info: info };
  if (index !== Math.floor(index) || index < 0 || index >= CAT_GAME_BASKETS)
    return { ok: false, why: 'Chỉ có bốn chiếc giỏ thôi', info: info };
  if (index === info.hint)
    return { ok: false, why: 'Giỏ này Mochi gạt ra rồi, trống không', info: info };
  if (g.guesses.indexOf(index) >= 0)
    return { ok: false, why: 'Giỏ này mở rồi', info: info };
  g.guesses.push(index);
  var answer = catGameAnswer(s, g.date), correct = index === answer;
  var out = { ok: true, correct: correct, index: index, done: false, won: false,
    coins: 0, shells: 0, exp: 0, bondGain: 0, levelUps: 0, text: '' };
  if (correct || g.guesses.length >= info.attempts) {
    g.done = true; g.won = correct; out.done = true; out.won = correct;
    out.answer = answer;
    s.stats.catGames = (s.stats.catGames || 0) + 1;
    var bond0 = s.cat.bond;
    s.cat.bond = Math.min(100, s.cat.bond + 1);
    out.bondGain = s.cat.bond - bond0;
    if (correct) {
      s.stats.catGameWins = (s.stats.catGameWins || 0) + 1;
      var r = catGameReward(s);
      out.coins = r.coins; out.shells = r.shells; out.exp = r.exp;
      addCoins(s, r.coins); addShells(s, r.shells);
      out.levelUps = addExp(s, r.exp);
      out.text = 'Đúng giỏ rồi! Mochi ngồi nhìn, đuôi ve vẩy rất đắc ý.';
    } else out.text = 'Hết lượt. Mochi tự lôi vỏ sò ra khoe rồi nằm xuống như chưa có gì.';
  } else out.text = 'Giỏ trống. Mochi chớp mắt, vẫn còn lượt đoán nữa.';
  out.info = catGameInfo(s, now);
  out.left = out.info.left;
  return out;
}

/* ---------- Thư bờ nước ----------
   Mười bốn mốc lớn thật (v16 thêm hang/84 loài), mỗi mốc một lá thư.
   ensureLetters chỉ ghi ngày thư TỚI (lúc game lần đầu thấy mốc) chứ
   không bịa ngày đạt mốc cho save cũ; chữ trong thư không nói "hôm
   nay" nên save cũ mở thư muộn vẫn đúng. Không thưởng: thành tựu và
   danh hiệu đã trả cho chính các mốc này rồi, thư là kỷ vật. */
var VILLAGE_LETTERS = [
  { id: 'tram-ca', key: 'caught', target: 100, from: 'Bác Ba quán nước',
    title: 'Trăm con cá đầu tiên', milestone: 'Câu 100 con cá',
    body: 'Quán bác dạo này ai cũng nhắc cần thủ mới. Trăm con cá rồi đấy, không còn là khách ghé chơi nữa. Hôm nào rảnh ghé quán, ly nước đầu bác mời.' },
  { id: 'nua-so', key: 'species', target: 36, from: 'Bé Na sổ tay thiên nhiên',
    title: 'Nửa bờ nước trong sổ', milestone: 'Gặp 36 loài cá',
    body: 'Sổ của cần thủ đã có ba mươi sáu loài rồi! Em đối chiếu với sổ tay của em, có mấy loài em còn chưa thấy. Phần còn lại khó hơn, nhưng em tin là được.' },
  { id: 'huyen-thoai', key: 'legendary', target: 1, from: 'Chị Mây chụp ảnh hồ',
    title: 'Con cá ai cũng kể', milestone: 'Câu cá Huyền Thoại đầu tiên',
    body: 'Cả bờ nước đang kể về con cá huyền thoại của bạn, mỗi người kể một cỡ khác nhau. Chị chỉ tiếc không có mặt lúc đó với máy ảnh. Lần sau nhớ gọi chị.' },
  { id: 'cau-vong', key: 'rainbow', target: 1, from: 'Chị Mây chụp ảnh hồ',
    title: 'Bảy màu dưới nước', milestone: 'Câu cá Cầu Vồng đầu tiên',
    body: 'Cá Cầu Vồng là thứ người ta câu cả đời chưa chắc đã gặp. Chị đã rửa tấm ảnh đẹp nhất của hồ để dành, nhưng con cá của bạn còn đẹp hơn.' },
  { id: 'lang-tin', key: 'ordersDone', target: 30, from: 'Cô Sáu chợ sớm',
    title: 'Cả chợ biết tên', milestone: 'Giao 30 đơn hàng làng',
    body: 'Ba mươi đơn rồi, sạp nào ở chợ cũng biết cần thủ này giao cá đúng hẹn. Cô viết thư này thay cả chợ: cảm ơn cháu, cứ thế mà làm.' },
  { id: 'be-an-tuong', key: 'bestTankScore', target: 350, from: 'Anh Tư tiệm cá cảnh',
    title: 'Cái bể đáng ngắm', milestone: 'Bể cá đạt 350 điểm triển lãm',
    body: 'Anh bán cá cảnh bao nhiêu năm, ít thấy bể nào chăm khéo như bể của bạn. Cá khỏe, nước trong, bày cũng có gu. Tiệm anh từ nay có đối thủ rồi.' },
  { id: 'ba-doi', key: 'maxGen', target: 3, from: 'Anh Tư tiệm cá cảnh',
    title: 'Ba đời cá trong một bể', milestone: 'Nuôi được cá con đời thứ 3',
    body: 'Nuôi tới đời thứ ba là chuyện của người kiên nhẫn thật sự. Mấy con cá con ấy mang cả bờ nước trong người. Anh phục.' },
  { id: 'mochi', key: 'bond', target: 80, from: 'Mochi',
    title: 'Dấu chân trên giấy', milestone: 'Thân thiết với Mochi đạt 80',
    body: 'Lá thư này không có chữ, chỉ có một dấu chân mèo in giữa tờ giấy và một chiếc lông vũ kẹp kèm. Thế là đủ hiểu rồi.' },
  { id: 'ho-trang', key: 'level', target: 22, from: 'Ông Hai sửa lưới',
    title: 'Đường lên Hồ Trăng', milestone: 'Đạt cấp 22, mở Hồ Trăng',
    body: 'Ông sửa lưới ở bờ này cả đời, số người lên được Hồ Trăng đếm trên đầu ngón tay. Nước trên đó lạnh và cá thì lạ. Đi thong thả, nhớ đường về.' },
  { id: 'khach-quy', key: 'guests', target: 8, from: 'Bà Lan nấu canh chua',
    title: 'Mâm cơm cả bờ nước', milestone: 'Xong đủ 8 đơn Sổ Khách Quý',
    body: 'Tám đơn lớn, tám nhà, không nhà nào bị bỏ dở. Bà nấu mâm cơm này là để cảm ơn cháu thay cả bờ nước. Ăn nhiều vào, còn câu tiếp.' },
  { id: 'tron-so', key: 'species', target: 72, from: 'Bé Na sổ tay thiên nhiên',
    title: 'Trọn bảy mươi hai loài', milestone: 'Gặp 72 loài cá',
    body: 'Bảy mươi hai loài rồi! Em kiểm tra ba lần, đúng từng con một. Sổ tay của em từ nay phải ghi thêm một dòng: có một cần thủ đã đi gần hết bờ nước.' },
  { id: 'hang-ngam', key: 'level', target: 28, from: 'Ông Hai sửa lưới',
    title: 'Đường xuống mạch ngầm', milestone: 'Đạt cấp 28, mở Hang Nước Ngầm',
    body: 'Dưới núi có một mạch nước lạnh, tối quanh năm và sáng bằng tinh thể. Ông chưa xuống bao giờ, chỉ nghe người già kể. Mang đèn, đi thong thả, mưa ngoài núi thì nước trong hang dâng đấy.' },
  { id: 'tron-so-84', key: 'species', target: 84, from: 'Bé Na sổ tay thiên nhiên',
    title: 'Tám mươi bốn loài', milestone: 'Gặp đủ 84 loài cá',
    body: 'Đủ 84 loài, kể cả mười hai loài trong hang sâu! Em phải khâu thêm một tập nữa vào sổ tay mới ghi hết. Từ nay bờ nước và mạch ngầm đều có tên cần thủ.' },
  { id: 'ngan-ca', key: 'caught', target: 1000, from: 'Bác Ba quán nước',
    title: 'Ngàn con cá', milestone: 'Câu 1.000 con cá',
    body: 'Một ngàn con cá. Quán bác treo tên cháu lên vách gỗ rồi, cạnh mấy ông lão làng ngày trước. Ngồi xuống, buổi này nước bác mời.' }
];
function letterValue(s, letter) {
  if (letter.key === 'guests') return guestsClaimedCount(s);
  return achValue(s, letter.key);
}
function ensureLetters(s, now) {
  now = typeof now === 'number' && isFinite(now) ? now : (s.lastTick || Date.now());
  var box = v8of(s).village.letters, fresh = [];
  VILLAGE_LETTERS.forEach(function (l) {
    if (!box[l.id] && letterValue(s, l) >= l.target) {
      box[l.id] = { at: now, read: false }; fresh.push(l.id);
    }
  });
  return fresh;
}
function letterList(s, now) {
  if (typeof now === 'number') ensureLetters(s, now);
  var box = v8of(s).village.letters;
  return VILLAGE_LETTERS.map(function (l) {
    var value = letterValue(s, l), got = box[l.id];
    return { id: l.id, letter: l, from: l.from, title: l.title,
      milestone: l.milestone, body: l.body,
      portrait: l.from === 'Mochi' ? '' : villageFolkOf(l.from).portrait,
      value: value, target: l.target, progress: Math.min(value, l.target),
      done: !!got || value >= l.target, at: got ? got.at || 0 : 0,
      read: !!(got && got.read), unread: !!(got && !got.read) };
  });
}
function readLetter(s, id, now) {
  now = typeof now === 'number' && isFinite(now) ? now : (s.lastTick || Date.now());
  ensureLetters(s, now);
  var box = v8of(s).village.letters;
  if (!box[id]) return { ok: false, why: 'Thư này chưa tới, mốc còn ở phía trước' };
  var first = !box[id].read;
  box[id].read = true;
  return { ok: true, first: first,
    letter: letterList(s).filter(function (x) { return x.id === id; })[0] };
}
function unreadLetters(s) {
  var box = v8of(s).village.letters;
  return Object.keys(box).filter(function (id) {
    return box[id] && !box[id].read &&
      VILLAGE_LETTERS.some(function (l) { return l.id === id; });
  }).length;
}

/* ---------- 15. Bản đồ kho báu bờ nước (đợt 14) ----------
   RESEARCH-V8.md mục 3 gọi rác/kho báu khi câu là "điểm cuối": rương
   ngẫu nhiên xong là hết chuyện. Vòng này nối đúng chỗ đó thành một
   đích trung hạn không hết hạn:
   - Bốn mảnh bản đồ. Rương kho báu câu tay được (3,5% lượt cắn, 7%
     khi Phao May Mắn còn lượt) cho ngay một mảnh; đồng thời cứ 14 con
     cá câu tay lên bờ mà chưa có mảnh mới là chắc chắn có một mảnh,
     nên không ai kẹt may rủi. Rác không tính, lưới bị động không tính
     (lưới đã có vòng riêng, mảnh phải đến từ buổi câu thật).
   - Đủ bốn mảnh thì dấu X hiện ở một nơi ĐÃ MỞ, ưu tiên nơi chưa có
     kỷ vật và khác nơi đang đứng nếu còn lựa chọn, để bản đồ là lý do
     đi lại bờ nước chứ không phải thưởng tại chỗ. Không điều kiện
     giờ/thời tiết (manh mối đã giữ phần đó), không hết hạn.
   - Đào bằng hành động câu thật: câu tay 3 con cá bất kỳ đúng nơi đó,
     con thứ ba làm rương lộ ra và mở luôn. Đang có bản đồ thì mảnh mới
     không cộng dồn (trần một bản đồ), mở xong vòng mới bắt đầu ngay.
   Cân bằng (test-v8-dot14.js mô phỏng 1.200 vòng mỗi nơi bằng chính
   rollCatch + hàm này, đồ cơ bản, cá lên bờ hết): trung bình khoảng
   50 lượt cắn / 46 con cá một rương, chậm nhất 59 con cá (4 x 14 + 3),
   tức khoảng 12 phút theo mốc 100 lượt/24 phút của đợt 5. Xu 300 x
   priceMul nơi cao nhất đã mở là 9,0-9,7% xu câu trong chính quãng
   đó, đồ xịn hơn thì tỉ lệ còn thấp hơn (manh mối một ngày
   còn hậu hơn nhiều cho 3-6 lượt đúng điều kiện), 4 vỏ sò dưới nhịp
   đơn làng/manh mối nên đơn vẫn là nguồn vỏ sò chính. Kỷ vật chỉ là
   kỷ vật: một món theo nơi (v16 bảy món), rương lặp lại ở nơi đã có kỷ vật bù thêm
   1 vỏ sò thay vì cho món trùng. Không trần ngày: nhịp của nó là
   chính số lượt câu, không ai phải canh giờ. */
var TREASURE_MAP = { pieces: 4, pityFish: 14, digFish: 3,
  coins: 300, shells: 4, exp: 70 };
var MAP_KEEPSAKES = [
  { name: 'Chuông Ao Làng', desc: 'Chuông đồng nhỏ, lắc nhẹ là nghe tiếng ao sau làng.' },
  { name: 'Đá Suối Trong', desc: 'Viên đá suối mài nhẵn, trong veo như nước đầu nguồn.' },
  { name: 'Gương Sen', desc: 'Gương đồng khắc hoa sen, soi thấy cả mặt hồ.' },
  { name: 'Mỏ Neo Sông', desc: 'Mỏ neo sắt nhỏ của một chiếc thuyền sông ngày trước.' },
  { name: 'Vỏ Ốc Biển', desc: 'Vỏ ốc lớn, áp tai vào vẫn nghe sóng vỗ cầu cảng.' },
  { name: 'Ngọc Hồ Trăng', desc: 'Viên ngọc lạnh, tối đến tự sáng mờ như trăng non.' },
  { name: 'Tinh Thể Mạch Ngầm', desc: 'Mảnh tinh thể xanh ngọc, cầm trong tay vẫn lạnh như nước hang.' }
];
var TREASURE_HINTS = [
  'Dấu X vẽ cạnh cầu gỗ sau làng.',
  'Dấu X nằm giữa mấy tảng đá suối.',
  'Dấu X ẩn dưới một lá sen lớn.',
  'Dấu X ở khúc sông nước chảy êm.',
  'Dấu X dưới chân cầu cảng gỗ.',
  'Dấu X nơi trăng soi xuống mặt hồ.',
  'Dấu X dưới chùm thạch nhũ phát sáng trong hang.'
];
function treasureMapReward(s, target) {
  var sc = questScale(s);
  var got = v8of(s).treasureMap.keepsakes.indexOf(target) >= 0;
  return { coins: Math.round(TREASURE_MAP.coins * sc.coins),
    shells: TREASURE_MAP.shells + (got ? 1 : 0),
    exp: Math.round(TREASURE_MAP.exp * sc.exp),
    keepsake: got ? null : Object.assign({ loc: target }, MAP_KEEPSAKES[target]),
    repeat: got };
}
function treasureMapInfo(s) {
  var tm = v8of(s).treasureMap;
  return { pieces: tm.pieces, piecesNeed: TREASURE_MAP.pieces,
    since: tm.since, pityFish: TREASURE_MAP.pityFish,
    fishToPiece: TREASURE_MAP.pityFish - tm.since,
    target: tm.target, dig: tm.dig, digNeed: TREASURE_MAP.digFish,
    opened: tm.opened, phase: tm.target >= 0 ? 'dig' : 'pieces',
    hint: tm.target >= 0 ? TREASURE_HINTS[tm.target] : '',
    reward: tm.target >= 0 ? treasureMapReward(s, tm.target) : null,
    keepsakeCount: tm.keepsakes.length,
    keepsakes: MAP_KEEPSAKES.map(function (k, i) {
      return Object.assign({ loc: i, got: tm.keepsakes.indexOf(i) >= 0,
        unlocked: locUnlocked(s, i) }, k);
    }) };
}
function pickTreasureTarget(s, current, rng) {
  var tm = v8of(s).treasureMap, open = unlockedLocs(s);
  var missing = open.filter(function (i) { return tm.keepsakes.indexOf(i) < 0; });
  var pool = missing.length ? missing : open;
  var away = pool.filter(function (i) { return i !== current; });
  if (away.length) pool = away;
  return pool[Math.floor(rng() * pool.length) % pool.length];
}
/* Một kết quả câu tay THẬT đi qua đây đúng một lần (app gọi trong
   applyCatch, sau khi cá/rương đã ghi sổ và cộng EXP của chính lượt
   đó, nên lên cấp mở nơi mới thì bản đồ vừa đủ mảnh thấy nơi mới
   ngay). kind: 'fish' cá đã lên bờ | 'treasure' rương ngẫu nhiên.
   Rác, cá thoát/đứt dây và cá lưới không gọi hàm này. */
function noteTreasureMap(s, kind, locIndex, rng) {
  rng = rng || Math.random;
  var tm = v8of(s).treasureMap;
  var out = { changed: false, piece: false, mapReady: false, digged: false,
    opened: false, loc: tm.target, pieces: tm.pieces, since: tm.since,
    dig: tm.dig, reward: null, levelUps: 0 };
  if ((kind !== 'fish' && kind !== 'treasure') || !LOCATIONS[locIndex])
    return out;
  if (tm.target >= 0) {
    /* Trần một bản đồ: đang có dấu X thì chỉ cá câu tay đúng nơi đó
       mới tiến, rương ngẫu nhiên và cá nơi khác không cộng dồn mảnh. */
    if (kind !== 'fish' || locIndex !== tm.target) return out;
    tm.dig++; out.changed = true; out.digged = true; out.dig = tm.dig;
    if (tm.dig < TREASURE_MAP.digFish) return out;
    var target = tm.target, reward = treasureMapReward(s, target);
    addCoins(s, reward.coins); addShells(s, reward.shells);
    out.levelUps = addExp(s, reward.exp);
    if (reward.keepsake) tm.keepsakes.push(target);
    tm.opened++; tm.pieces = 0; tm.since = 0; tm.target = -1; tm.dig = 0;
    out.opened = true; out.loc = target; out.reward = reward;
    out.pieces = 0; out.since = 0; out.dig = 0;
    return out;
  }
  if (kind === 'fish') {
    tm.since++; out.changed = true; out.since = tm.since;
    if (tm.since < TREASURE_MAP.pityFish) return out;
  }
  tm.pieces++; tm.since = 0;
  out.changed = true; out.piece = true; out.pieces = tm.pieces; out.since = 0;
  if (tm.pieces >= TREASURE_MAP.pieces) {
    tm.target = pickTreasureTarget(s, locIndex, rng); tm.dig = 0;
    out.mapReady = true; out.loc = tm.target;
  }
  return out;
}

/* ---------- 16. Sổ cá thông minh + ghim loài còn thiếu (đợt 15) ----------
   Sổ cũ đã có các nơi, bóng cá/dấu hỏi, độ hiếm, trăng và nút đi đúng
   nơi; phần thiếu thật là lọc còn thiếu, gợi ý dùng được và một đích
   dài hạn người chơi tự chọn. Mọi câu gợi ý dưới đây đọc đúng các hệ
   số ĐANG ăn vào rollSpecies/rollCatch, không bịa điều kiện riêng:
   - Loài chỉ nằm trong bể loài của nơi nó sống. Không cần/mồi nào nhắm
     riêng một loài: cần, mồi, Bùa May Mắn, thân thiết Mochi, quăng
     vùng vàng, mưa/mây/đêm/sự kiện, nơi của tuần, nơi đẹp của mùa và
     Bùa Vỏ Sò chỉ cộng vào một "bonus cá hiếm" chung, và bonus đó chỉ
     nâng loài Khá trở lên. Loài Thường được nói thẳng là đồ cá hiếm
     không giúp riêng, thay vì mẹo chung chung kiểu cũ.
   - Cá đêm ngoài Hồ Trăng (hai loài mỗi nơi) nhân trọng số theo đêm/
     Trăng Tròn và vẫn ra được ban ngày. Ở Hồ Trăng loài nào cũng là cá
     đêm nên hệ số đêm triệt tiêu giữa các loài: sổ nói đúng như vậy,
     chỉ bonus cá hiếm của đêm/sự kiện còn giúp loài Khá trở lên.
   - Loài của mùa gấp đôi trọng số (chỉ bốn vị trí trong bảng loài có
     mùa riêng), manh mối đúng nơi đúng điều kiện gấp 3 khi câu tay,
     Thính Cá Lạ nhân 4 mọi loài chưa gặp khi câu tay (nơi chưa gặp
     loài nào thì hệ số triệt tiêu, nên chỉ tính là đang có lợi khi
     nơi đó đã có loài trong sổ). Chạng vạng không
     tự đổi tỉ lệ nên không được quảng cáo, trừ khi nó là điều kiện của
     manh mối đang có.
   Ghim tối đa một loài chưa gặp, không hết hạn, không đổi tỉ lệ và
   không thưởng: manh mối vẫn là việc ngày có thưởng, ghim chỉ là dấu
   nhớ dài hạn. Tên/hình loài chưa gặp vẫn giấu như sổ cũ. */
function speciesSeen(s, id) {
  return !!(s.collection && s.collection[id] && s.collection[id].n > 0);
}
function collectionList(s, locIndex, filter) {
  var loc = LOCATIONS[locIndex] ? locIndex : 0;
  if (['all', 'missing', 'seen'].indexOf(filter) < 0) filter = 'all';
  var all = SPECIES.filter(function (sp) { return sp.loc === loc; });
  var seen = all.filter(function (sp) { return speciesSeen(s, sp.id); });
  var missing = all.filter(function (sp) { return !speciesSeen(s, sp.id); });
  return { loc: loc, location: LOCATIONS[loc], filter: filter,
    items: filter === 'missing' ? missing : filter === 'seen' ? seen : all,
    total: all.length, seen: seen.length, missing: missing.length,
    unlocked: locUnlocked(s, loc) };
}
function speciesGuide(s, id, env) {
  var sp = SPECIES_BY_ID[id]; if (!sp) return null;
  var v = v8of(s), loc = LOCATIONS[sp.loc], rec = s.collection[sp.id] || null;
  var got = speciesSeen(s, sp.id), unlocked = locUnlocked(s, sp.loc);
  env = env || envAt(s.lastTick || 0);
  var se = SEASONS[v.season.id] || null;
  var ownSeason = Object.keys(SEASONS).map(function (k) { return SEASONS[k]; })
    .filter(function (x) { return x.fishIndex === sp.index; })[0] || null;
  var seasonNow = !!(se && ownSeason && se.id === ownSeason.id);
  var seasonLoc = !!(se && se.locs.indexOf(sp.loc) >= 0);
  var featured = v.weekly.featured === sp.loc;
  var clue = v.clue && !v.clue.done && v.clue.sp === sp.id ? v.clue : null;
  var clueNow = !!(clue && clue.loc === sp.loc && clueConditionMet(clue, env));
  var moon = loc.kind === 'moon', cave = loc.kind === 'cave',
    nightSpecies = sp.night && !moon;
  /* Yếu tố đang có lợi THẬT cho chính loài này trong rollSpecies:
     bonus cá hiếm chỉ tính cho Khá trở lên, Thính Cá Lạ chỉ cho loài
     chưa gặp, hệ số đêm riêng chỉ ngoài Hồ Trăng. */
  var factors = [];
  function add(code, label) { factors.push({ id: code, label: label }); }
  if (!got && clueNow) add('clue', 'manh mối đúng lúc (gấp 3)');
  if (!got && v.buffs.missing > 0 && collectionList(s, sp.loc, 'all').seen > 0)
    add('missing', 'Thính Cá Lạ (gấp 4)');
  if (seasonNow) add('season-fish', 'loài của mùa (gấp đôi)');
  if (nightSpecies && env.night)
    add('night', env.event === 'trangtron' ? 'Trăng Tròn' : 'trời tối');
  if (sp.rarity >= 1) {
    /* v16: yếu tố hang đúng envRareBonus(env, loc) — chỉ mưa/nước dâng,
       không quảng cáo mây/đêm/trăng dưới núi. */
    if (env.event === 'muaca') add('event', cave ? 'nước dâng mạnh' : 'Mưa Cá');
    else if (!cave && env.event === 'trangtron' && !nightSpecies) add('event', 'Trăng Tròn');
    if (env.weather === 'mua' && env.event !== 'muaca')
      add('rain', cave ? 'mưa ngoài hang, nước dâng' : 'trời mưa');
    else if (!cave && env.weather === 'may') add('cloud', 'nhiều mây');
    if (!cave && env.night && !nightSpecies && env.event !== 'trangtron') add('night', 'trời tối');
    if (featured) add('weekly', 'nơi của tuần lễ');
    if (seasonLoc) add('season-loc', 'nơi đẹp của mùa');
    if (v.buffs.rare > 0) add('rare-buff', 'Bùa Vỏ Sò');
  }
  var status = !unlocked ? 'khoa'
    : nightSpecies && !env.night && !clueNow ? 'chua'
    : factors.length ? 'hop' : 'thuong';
  var nowText = !unlocked
      ? 'Lúc này nơi chưa mở — ' + loc.name + ' mở ở cấp ' + loc.level + '.'
    : status === 'chua'
      ? 'Lúc này chưa hợp lắm: chờ trời tối sẽ dễ gặp hơn.'
    : factors.length
      ? 'Lúc này đang có lợi: ' + factors.slice(0, 3).map(function (x) {
          return x.label; }).join(' · ') + '.'
    : sp.rarity === 0 ? 'Lúc này câu bình thường là được.'
      : cave ? 'Lúc này bình thường; mưa ngoài hang làm nước dâng sẽ dễ hơn.'
      : 'Lúc này bình thường; mưa, đêm hay sự kiện sẽ dễ hơn.';
  var sets = COLLECTION_SETS.filter(function (set) {
    return set.kind === 'species' && set.species.indexOf(sp.id) >= 0;
  }).map(function (set) {
    var p = setProgress(s, set);
    return { id: set.id, name: set.name, have: p.have, target: p.target,
      done: p.done, claimed: p.claimed };
  });
  /* Dòng bộ bỏ hai bộ Bách Khoa (tiến độ đó đã ở đầu sổ) để còn chỗ
     cho bộ của nơi và bộ đêm/Sử Thi/Huyền Thoại thật sự liên quan. */
  var setText = 'Bộ: ' + sets.filter(function (x) {
      return x.id !== 'tron72' && x.id !== 'tron84';
    })
    .map(function (x) { return x.name + ' ' + x.have + '/' + x.target; }).join(' · ');
  var lines = [];
  if (!got && clue)
    lines.push('Đang là manh mối hôm nay: câu tay ' +
      CLUE_CONDITIONS[clue.condition].name + ' dễ ra gấp 3.');
  if (nightSpecies)
    lines.push('Cá đêm: trời tối dễ gặp hơn rõ, Trăng Tròn tốt nhất; ban ngày vẫn gặp được. Lưới Cá Đêm cũng ưu tiên cá đêm gấp 5.');
  else if (moon)
    lines.push('Hồ Trăng loài nào cũng cá đêm nên đêm không ưu tiên riêng loài này.');
  else if (cave)
    lines.push('Hang tối quanh năm: ngày, đêm hay trăng không đổi tỉ lệ; mưa ngoài hang làm mạch nước dâng.');
  if (sp.rarity === 0)
    lines.push('Loài Thường: đồ cá hiếm không giúp riêng, cứ câu đều ở đây.');
  else if (cave)
    lines.push(sp.rarity === 1
      ? 'Nước dâng, vùng vàng và đồ cá hiếm giúp thêm một ít.'
      : 'Nước dâng, vùng vàng và cần/mồi/bùa cá hiếm đều giúp.');
  else if (sp.rarity === 1)
    lines.push('Mưa, đêm, sự kiện, vùng vàng và đồ cá hiếm giúp thêm một ít.');
  else
    lines.push('Mưa, đêm, sự kiện, vùng vàng và cần/mồi/bùa cá hiếm đều giúp.');
  if (ownSeason)
    lines.push('Loài của ' + ownSeason.name + ': ' +
      (seasonNow ? 'mùa này' : 'tới mùa đó') + ' dễ xuất hiện gấp đôi.');
  if (!got)
    lines.push(v.buffs.missing > 0
      ? 'Thính Cá Lạ còn ' + v.buffs.missing +
          ' con: loài chưa gặp được ưu tiên gấp 4 so với loài đã gặp.'
      : 'Thính Cá Lạ ở xưởng: loài chưa gặp được ưu tiên gấp 4 so với loài đã gặp.');
  return { species: sp, loc: sp.loc, location: loc, unlocked: unlocked,
    got: got, record: rec, rarity: RARITIES[sp.rarity],
    pinned: v.pinnedSpecies === sp.id, nightSpecies: nightSpecies, moon: moon, cave: cave,
    ownSeason: ownSeason, seasonNow: seasonNow, seasonLoc: seasonLoc,
    featured: featured, clue: clue, clueNow: clueNow,
    buffs: { missing: v.buffs.missing || 0, rare: v.buffs.rare || 0 },
    factors: factors, status: status, nowText: nowText,
    lines: lines, sets: sets, setText: setText };
}
function pinnedSpeciesInfo(s, env) {
  var id = v8of(s).pinnedSpecies;
  return id ? speciesGuide(s, id, env) : null;
}
function pinSpecies(s, id) {
  var v = v8of(s), sp = SPECIES_BY_ID[id];
  if (!sp) return { ok: false, why: 'Không có loài này trong sổ', pinned: v.pinnedSpecies };
  if (speciesSeen(s, id))
    return { ok: false, why: 'Loài này gặp rồi, ghim một loài còn thiếu nhé',
      pinned: v.pinnedSpecies };
  var previous = v.pinnedSpecies;
  v.pinnedSpecies = id;                 /* ghim loài mới là đổi ghim, trần một */
  return { ok: true, pinned: id, previous: previous, species: sp };
}
function unpinSpecies(s) {
  var v = v8of(s), previous = v.pinnedSpecies;
  v.pinnedSpecies = '';
  return { ok: !!previous, pinned: '', previous: previous };
}

/* ---------- 17. Kế hoạch bể + chọn cặp nhân giống (đợt 16) ----------
   Nghiên cứu đợt 5 thấy người chơi nhẹ không nhân giống vì bể đầy và
   không ai nhắc giữ cặp (RESEARCH-V8.md mục 15). Kế hoạch này chỉ đọc
   trạng thái thật rồi chỉ MỘT việc tiếp theo, không thưởng thêm, không
   tự chăm bể, không popup: cho ăn/vệ sinh/thu xu/nhân giống vẫn là
   nút người chơi tự bấm, đúng các hàm cũ.
   - Ngưỡng khẩn mượn Chuyện làng (no < 35, sạch < 40, xu chờ >= 40)
     để hai chỗ không nói hai tiếng; điều kiện cá con mượn BREED_NEED.
   - Dự báo cá con chỉ nói phần code bảo đảm (cùng loài, đời, luôn một
     tính cách, 55% thừa hưởng tính cách bố mẹ) và tỉ lệ biến thể thật
     của babyVariantChances, ghi rõ là may rủi chứ không hứa kết quả.
   - Ghim Sổ Cá đợt 15 chỉ hợp lệ cho loài chưa gặp; cá đang trong bể
     gần như luôn đã gặp nên kế hoạch không ép ghim, chỉ mở đường ghim
     khi loài thật sự chưa có trong sổ (save lạ), không phá ghim cũ
     trừ khi người chơi tự bấm. */
function planNum(n) {
  return Math.round(n).toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.');
}
function planPct(x) {
  return String(Math.round(x * 1000) / 10).replace('.', ',') + '%';
}
function babyForecast(parents) {
  var ch = babyVariantChances(parents);
  var gen = Math.max.apply(null, parents.map(function (f) { return f.gen || 0; })) + 1;
  var names = [];
  parents.forEach(function (f) {
    if (FISH_TRAITS[f.trait] && names.indexOf(FISH_TRAITS[f.trait].name) < 0)
      names.push(FISH_TRAITS[f.trait].name);
  });
  return { generation: gen, chances: ch,
    text: 'Bé đời ' + gen + ' · Vàng ' + planPct(ch.vang) +
      ' · Cầu Vồng ' + planPct(ch.cauvong) + ' (may rủi)',
    traitText: names.length
      ? 'Chắc có 1 tính cách, 55% giống ' + names.join('/') + '.'
      : 'Chắc có 1 tính cách: Khỏe, Lấp Lánh, Lớn Nhanh, Hiền.' };
}
function tankPlanCandidate(s, free) {
  var v = v8of(s);
  var tank = s.tank.fish.filter(function (f) { return f && SPECIES_BY_ID[f.sp]; });
  var basket = (s.basket || []).filter(function (f) { return f && SPECIES_BY_ID[f.sp]; });
  function best(list) {
    return list.slice().sort(function (a, b) { return fishValue(b) - fishValue(a); })[0] || null;
  }
  function wrap(kind, sp, tankFish, basketFish, parents) {
    return { kind: kind, species: sp, tankFish: tankFish || null,
      basketFish: basketFish || null, parents: parents || null,
      loc: sp.loc, location: LOCATIONS[sp.loc], unlocked: locUnlocked(s, sp.loc),
      seen: speciesSeen(s, sp.id), pinned: v.pinnedSpecies === sp.id,
      pinable: !speciesSeen(s, sp.id) && v.pinnedSpecies !== sp.id,
      forecast: parents ? babyForecast(parents) : null };
  }
  /* Gần nhất trước: con trong bể đã có bạn cùng loài trong giỏ, rồi
     cặp sẵn trong giỏ, rồi con trong bể thiếu bạn (nơi đã mở, đời cao,
     loài dễ gặp trước), cuối cùng con giỏ đáng thả vào bể trống. */
  var counts = {};
  tank.forEach(function (f) { counts[f.sp] = (counts[f.sp] || 0) + 1; });
  var singles = tank.filter(function (f) { return counts[f.sp] === 1; });
  function singleRank(a, b) {
    var sa = SPECIES_BY_ID[a.sp], sb = SPECIES_BY_ID[b.sp];
    return (locUnlocked(s, sb.loc) - locUnlocked(s, sa.loc)) ||
      ((b.gen || 0) - (a.gen || 0)) || (sa.rarity - sb.rarity) ||
      (fishValue(b) - fishValue(a));
  }
  var withMate = singles.filter(function (f) {
    return basket.some(function (x) { return x.sp === f.sp; });
  }).sort(singleRank);
  if (withMate.length) {
    var f0 = withMate[0];
    var mate = best(basket.filter(function (x) { return x.sp === f0.sp; }));
    return wrap('gio-ghep', SPECIES_BY_ID[f0.sp], f0, mate, [f0, mate]);
  }
  var bySp = {};
  basket.forEach(function (f) { (bySp[f.sp] = bySp[f.sp] || []).push(f); });
  var basketPairs = Object.keys(bySp).filter(function (id) { return bySp[id].length >= 2; })
    .map(function (id) {
      return bySp[id].slice().sort(function (a, b) { return fishValue(b) - fishValue(a); }).slice(0, 2);
    }).sort(function (a, b) {
      return (Math.max(b[0].gen || 0, b[1].gen || 0) - Math.max(a[0].gen || 0, a[1].gen || 0)) ||
        (fishValue(b[0]) + fishValue(b[1]) - fishValue(a[0]) - fishValue(a[1]));
    });
  if (basketPairs.length && free >= 2)
    return wrap('gio-cap', SPECIES_BY_ID[basketPairs[0][0].sp], null,
      basketPairs[0][0], basketPairs[0]);
  if (singles.length) {
    var f1 = singles.slice().sort(singleRank)[0];
    return wrap('can-cau', SPECIES_BY_ID[f1.sp], f1, null, null);
  }
  if (!tank.length && basket.length) {
    var f2 = best(basket);
    return wrap('gio-mot', SPECIES_BY_ID[f2.sp], null, f2, null);
  }
  return null;
}
function tankPlan(s, now) {
  now = typeof now === 'number' && isFinite(now) ? now : (s.lastTick || Date.now());
  var v = v8of(s), t = s.tank, cap = tankCap(t.level), count = t.fish.length;
  var free = Math.max(0, cap - count), happy = tankHappy(s);
  var pending = Math.floor(t.pending || 0), pairs = breedPairs(s);
  var chosen = v.breedSpecies;
  var pair = pairs.filter(function (x) { return x.sp === chosen; })[0] || pairs[0] || null;
  var candidate = pair ? null : tankPlanCandidate(s, free);
  var exh = exhibitionInfo(s, now);
  var restMs = Math.max(0, (t.breedReady || 0) - now);
  var restMin = Math.ceil(restMs / 60000);
  var blockers = [];
  if (pair) {
    if (!free) blockers.push({ id: 'cho', text: 'chừa 1 chỗ cho cá con' });
    if (t.clean < BREED_NEED.clean)
      blockers.push({ id: 'sach', text: 'sạch ' + Math.round(t.clean) + '/' + BREED_NEED.clean });
    if (happy < BREED_NEED.happy)
      blockers.push({ id: 'vui', text: 'vui ' + happy + '/' + BREED_NEED.happy });
    if (restMs) blockers.push({ id: 'nghi', text: 'nghỉ thêm ' + restMin + ' phút' });
  }
  var ready = !!pair && !blockers.length;
  var forecast = pair ? babyForecast(pair.parents)
    : candidate ? candidate.forecast : null;
  var upgradePrice = t.level < TANK_PRICES.length ? TANK_PRICES[t.level] : null;
  function act(kind, label, extra) {
    return Object.assign({ kind: kind, label: label }, extra || {});
  }
  function spaceAction() {
    return upgradePrice && s.coins >= upgradePrice
      ? act('upgrade', 'Nâng bể · ' + planNum(upgradePrice) + ' xu')
      : act('tankFish', 'Xem cá nuôi');
  }
  function spaceText(need) {
    return 'Cần chừa ' + need + ' chỗ: ' +
      (upgradePrice ? 'nâng bể ' + planNum(upgradePrice) + ' xu, ' : 'bể đã lớn nhất, ') +
      'bán hoặc đưa cá về giỏ.';
  }
  /* Hành động của thẻ nhân giống, độc lập việc khẩn ở thẻ trên. */
  var breedAction = null, status = '';
  if (pair) {
    status = ready
      ? 'Sẵn sàng: còn ' + free + ' chỗ · vui ' + happy + ' · sạch ' + Math.round(t.clean) + '.'
      : 'Còn thiếu: ' + blockers.map(function (x) { return x.text; }).join(' · ') + '.';
    breedAction = act('breed', 'Nhân giống');
  } else if (candidate && candidate.kind === 'gio-ghep') {
    status = !free ? 'Giỏ có bạn cùng loài, nhưng bể đầy. ' + spaceText(2)
      : free === 1 ? 'Giỏ có bạn cùng loài. Thả vào là bể đầy, cá con vẫn cần thêm 1 chỗ.'
      : 'Giỏ có đúng bạn cùng loài, bể còn ' + free + ' chỗ.';
    breedAction = free ? act('toTank', 'Thả bạn vào bể', { fish: candidate.basketFish })
      : spaceAction();
  } else if (candidate && candidate.kind === 'gio-cap') {
    status = free === 2
      ? 'Giỏ có sẵn một cặp. Thả cả hai là bể đầy, cá con vẫn cần thêm 1 chỗ.'
      : 'Giỏ có sẵn một cặp cùng loài, bể còn ' + free + ' chỗ.';
    breedAction = act('toTankPair', 'Thả cả cặp vào bể', { fishes: candidate.parents });
  } else if (candidate && candidate.kind === 'can-cau') {
    status = !candidate.unlocked
      ? 'Thiếu một con cùng loài ở ' + candidate.location.name +
        ', nơi đó mở ở cấp ' + candidate.location.level + '.'
      : 'Thiếu một con ' + candidate.species.name + ' nữa ở ' + candidate.location.name +
        (free <= 1 ? '; nhớ chừa chỗ cho cả bạn lẫn cá con.' : '.');
    breedAction = !free ? spaceAction()
      : candidate.unlocked
        ? act('travel', 'Đến ' + candidate.location.name, { loc: candidate.loc })
        : act('fish', 'Đi câu lên cấp');
  } else if (candidate && candidate.kind === 'gio-mot') {
    status = 'Bể trống. Thả một con vào nuôi trước, rồi giữ bạn cùng loài.';
    breedAction = act('toTank', 'Thả con này vào bể', { fish: candidate.basketFish });
  } else {
    status = count ? 'Chưa có cặp nào. Giữ hai cá cùng loài và chừa một chỗ nhé.'
      : 'Bể trống. Câu cá rồi thả vào nuôi, bể tự sinh xu.';
    breedAction = act(count ? 'fish' : (s.basket.length ? 'basket' : 'fish'),
      count || !s.basket.length ? 'Đi câu cá' : 'Mở giỏ cá');
  }

  var exhNeed = exh.next ? exh.next.score - exh.score : 0;
  var exhNear = !!exh.next && (exhNeed <= 60 || exh.score >= exh.next.score * 0.85);
  var next = null;
  function setNext(id, title, text, short, action) {
    next = { id: id, title: title, text: text, short: short, action: action };
  }
  if (!count && candidate && candidate.kind === 'gio-cap')
    setNext('gio-cap', 'Thả cặp cá trong giỏ vào bể',
      'Giỏ có hai con ' + candidate.species.name + '. Nuôi cho vui sạch là có cá con.',
      'Thả cặp vào bể', breedAction);
  else if (!count)
    setNext('trong', 'Bể đang trống',
      s.basket.length ? 'Giỏ có ' + s.basket.length + ' con. Thả một con vào nuôi, bể tự sinh xu.'
        : 'Câu được con nào ưng ý thì thả vào nuôi, bể tự sinh xu.',
      s.basket.length ? 'Thả cá vào bể' : 'Đi câu cá',
      act(s.basket.length ? 'basket' : 'fish', s.basket.length ? 'Mở giỏ cá' : 'Đi câu cá'));
  else if (t.food < 35 && s.coins >= 20)
    setNext('doi', 'Cho bể ăn',
      'Thức ăn còn ' + Math.round(t.food) + '/100. No bụng thì cá vui và lớn tốt hơn.',
      'Cho bể ăn', act('feed', 'Cho ăn · 20 xu'));
  else if (t.food < 35 && pending > 0)
    setNext('doi', 'Thu xu rồi cho bể ăn',
      'Bể đói mà túi chưa đủ 20 xu. Bể đang chờ ' + planNum(pending) + ' xu.',
      'Thu xu trong bể', act('collect', 'Thu ' + planNum(pending) + ' xu'));
  else if (t.food < 35)
    setNext('doi', 'Kiếm 20 xu cho bể ăn',
      'Thức ăn còn ' + Math.round(t.food) + '/100, một bữa là 20 xu. Câu hoặc bán cá nhé.',
      'Kiếm xu cho bể ăn', act('fish', 'Đi câu cá'));
  else if (t.clean < 40)
    setNext('duc', 'Vệ sinh bể',
      'Nước đục, sạch còn ' + Math.round(t.clean) + '/100. Vệ sinh miễn phí, cá vui ngay.',
      'Vệ sinh bể', act('clean', 'Vệ sinh bể'));
  else if (exh.canClaim)
    setNext('trienlam', 'Nhận thưởng triển lãm',
      'Bể đạt ' + planNum(exh.score) + ' điểm, bậc ' + exh.tierInfo.name + ' tuần này.',
      'Nhận triển lãm', act('exhibition', 'Mở triển lãm'));
  else if (pending >= 40)
    setNext('xu', 'Thu xu trong bể',
      'Bể đã sinh ' + planNum(pending) + ' xu đang chờ, khoảng ' +
        planNum(tankIncomePerHour(s)) + ' xu mỗi giờ.',
      'Thu xu trong bể', act('collect', 'Thu ' + planNum(pending) + ' xu'));
  else if (pair && !free)
    setNext('cho', 'Chừa một chỗ cho cá con',
      'Cặp ' + pair.species.name + ' đã có nhưng bể đầy ' + count + '/' + cap + '. ' + spaceText(1),
      'Chừa chỗ cho cá con', spaceAction());
  else if (pair && t.clean < BREED_NEED.clean)
    setNext('sach', 'Vệ sinh cho đủ sạch',
      'Cặp ' + pair.species.name + ' cần sạch ít nhất 55, bể đang ' + Math.round(t.clean) + '.',
      'Vệ sinh bể', act('clean', 'Vệ sinh bể'));
  else if (pair && happy < BREED_NEED.happy && t.clean <= 94)
    setNext('vui', 'Vệ sinh cho cá vui hơn',
      'Cặp cần vui ít nhất 60, bể đang ' + happy + '. Nước sạch là cách nhanh và miễn phí.',
      'Vệ sinh bể', act('clean', 'Vệ sinh bể'));
  else if (pair && happy < BREED_NEED.happy && s.coins >= 20)
    setNext('vui', 'Cho ăn cho cá vui hơn',
      'Cặp cần vui ít nhất 60, bể đang ' + happy + ', thức ăn ' + Math.round(t.food) + '/100.',
      'Cho bể ăn', act('feed', 'Cho ăn · 20 xu'));
  else if (pair && happy < BREED_NEED.happy)
    setNext('vui', 'Kiếm 20 xu cho bể ăn',
      'Cặp cần vui ít nhất 60, bể đang ' + happy + '. Một bữa ăn là 20 xu.',
      'Kiếm xu cho bể ăn', act('fish', 'Đi câu cá'));
  else if (ready)
    setNext('san-sang', 'Cặp cá sẵn sàng',
      'Hai con ' + pair.species.name + ', còn ' + free + ' chỗ, vui ' + happy +
        ', sạch ' + Math.round(t.clean) + '. Đón cá con thôi.',
      'Đón cá con', act('breed', 'Xem nhân giống'));
  else if (!pair && candidate && candidate.kind === 'gio-ghep' && !free)
    setNext('cho', 'Chừa chỗ cho bạn của cá',
      'Giỏ có bạn của ' + candidate.species.name + ' nhưng bể đầy. ' + spaceText(2),
      'Chừa chỗ trong bể', spaceAction());
  else if (!pair && candidate && (candidate.kind === 'gio-ghep' || candidate.kind === 'gio-cap'))
    setNext(candidate.kind, candidate.kind === 'gio-ghep' ? 'Bạn cùng loài đang trong giỏ' : 'Cặp cá đang trong giỏ',
      status, 'Thả cá vào bể', breedAction);
  else if (!pair && candidate && candidate.kind === 'can-cau' && !free)
    setNext('cho', 'Bể đầy, chưa có cặp',
      'Bể đầy ' + count + '/' + cap + ' mà chưa cặp nào. ' + spaceText(2),
      'Chừa chỗ trong bể', spaceAction());
  else if (!pair && candidate && candidate.kind === 'can-cau')
    setNext('thieu-ban', 'Thiếu một con cùng loài', status,
      candidate.unlocked ? 'Câu bạn cho cá' : 'Câu lên cấp', breedAction);
  else if (exhNear)
    setNext('gan-bac', 'Bể gần bậc triển lãm',
      'Còn ' + planNum(exhNeed) + ' điểm tới ' + exh.next.name +
        '. Cá quý, biến thể, đời cá và đa dạng ăn điểm nhất.',
      'Gần bậc triển lãm', act('exhibition', 'Mở triển lãm'));
  else if (pair && restMs)
    setNext('nghi', 'Cặp cá đang nghỉ',
      'Cặp ' + pair.species.name + ' nghỉ thêm ' + restMin +
        ' phút. Cứ đi câu, bể vẫn tự sinh xu.',
      'Cặp đang nghỉ', act('fish', 'Đi câu trong lúc chờ'));
  else if (count >= cap)
    setNext('day', 'Bể đầy và yên ổn',
      'Bể đầy ' + count + '/' + cap + ' con, vui ' + happy + '/100. Chọn lọc cá quý hơn nhé.',
      'Xem cá nuôi', act('tankFish', 'Xem cá nuôi'));
  else
    setNext('yen', 'Bể đang yên ổn',
      'Bể có ' + count + ' con, vui ' + happy + '/100, khoảng ' +
        planNum(tankIncomePerHour(s)) + ' xu mỗi giờ.',
      'Bể yên ổn', act('exhibition', 'Xem triển lãm'));

  return { now: now, cap: cap, count: count, free: free, food: t.food,
    clean: t.clean, happy: happy, pending: pending,
    income: tankIncomePerHour(s), pairs: pairs, pair: pair,
    chosen: chosen, auto: !chosen, candidate: candidate,
    blockers: blockers, ready: ready, restMs: restMs, restMin: restMin,
    forecast: forecast, status: status, breedAction: breedAction,
    exhibition: exh, exhibitionNeed: exhNeed, exhibitionNear: exhNear,
    upgradePrice: upgradePrice, next: next };
}


/* =====================================================================
   V13 — ba vùng nước, bóng cá thật (kết quả quyết định sớm), bốn kiểu
   giãy, ổ cá động, sáu thủy quái, móc chuẩn + chuỗi sạch, NPC ghé cầu
   mỗi ngày, ngoại hình, bể kéo thả/gõ tên/cho ăn tương tác.
   Giữ nguyên 6 nơi / 72 loài / mọi hệ v8-v12; trạng thái mới nằm gọn
   trong s.v13, save cũ không có khối này thì v13of() bù rỗng. Khóa
   localStorage và version save không đổi.
   ===================================================================== */

/* ---------- Ba vùng nước ----------
   Gần bờ: cắn nhanh, cá thường/nhỏ nhiều hơn, kéo nhẹ. Giữa: đúng cân
   bằng v12 (mọi hệ số 1/0). Xa: chờ lâu hơn một chút, cá to/hiếm hơn,
   kéo khó hơn. Bonus âm ở vùng gần có sàn trong rollSpecies nên không
   loài nào bị khóa cứng ở bất kỳ vùng nào. Lưới không đi qua vùng nước:
   rollNetFish giữ nguyên logic cũ và không bao giờ bắt thủy quái. */
var WATER_ZONES = {
  near: { id: 'near', name: 'Gần bờ', biteMul: 0.76, rareBonus: -0.20,
    sizeMul: 0.92, difficulty: 0.90, xLo: 0, xHi: 1 / 3,
    desc: 'Cá cắn nhanh, hiền và nhỏ hơn' },
  mid:  { id: 'mid', name: 'Giữa nước', biteMul: 1, rareBonus: 0,
    sizeMul: 1, difficulty: 1, xLo: 1 / 3, xHi: 2 / 3,
    desc: 'Cân bằng đủ mọi loài' },
  far:  { id: 'far', name: 'Nước xa', biteMul: 1.24, rareBonus: 0.30,
    sizeMul: 1.10, difficulty: 1.13, xLo: 2 / 3, xHi: 1,
    desc: 'Chờ lâu hơn một chút, cá to và hiếm hơn, kéo khó hơn' }
};
function zoneOf(id) { return WATER_ZONES[id] || WATER_ZONES.mid; }
/* x chuẩn hóa 0..1 trên dải quăng (0 = sát bờ, 1 = xa nhất) */
function zoneForX(x) {
  x = clamp(+x || 0, 0, 1);
  return x < 1 / 3 ? 'near' : x < 2 / 3 ? 'mid' : 'far';
}
/* Lực quăng 0..1 của app ánh xạ thẳng sang dải quăng */
function zoneForPower(p) { return zoneForX(p); }

/* ---------- Ổ cá động ---------- */
var HOTSPOT = { biteMul: 0.55, rareBonus: 0.25, sizeMul: 1.08,
  radius: 0.10, radiusY: 0.22, spawnChance: 0.5,
  checkMs: 60000, cooldownMs: 150000, lifeMs: 5 * 60000,
  castsMin: 3, castsMax: 5 };

/* ---------- Bốn kiểu giãy ----------
   Gán theo vị trí loài trong nơi (và như vậy theo độ hiếm): cá Thường
   hiền/lì, cá Khá bắt đầu lao và đảo, Hiếm lao/đảo, Sử Thi lao từng
   đợt, Huyền Thoại đảo khó đoán + một đợt giãy cuối trong stepFight. */
var FIGHT_PATTERNS = {
  gentle:   { id: 'gentle', name: 'Hiền', struggleText: 'Cựa nhẹ',
    pullMul: 0.78, progressMul: 1.04, calmMul: 1, decayMul: 0.7 },
  stubborn: { id: 'stubborn', name: 'Lì', struggleText: 'Ghì chặt',
    pullMul: 0.92, progressMul: 0.94, calmMul: 1, decayMul: 0.8 },
  surger:   { id: 'surger', name: 'Lao từng đợt', struggleText: 'Lao ra xa!',
    pullMul: 1.28, progressMul: 1, calmMul: 1.12, decayMul: 1.5 },
  erratic:  { id: 'erratic', name: 'Đảo khó đoán', struggleText: 'Đảo liên tục!',
    pullMul: 1.05, progressMul: 1, calmMul: 1.05, decayMul: 1.1 }
};
var FIGHT_PATTERN_BY_INDEX = ['gentle', 'gentle', 'stubborn', 'gentle', 'stubborn',
  'surger', 'stubborn', 'erratic', 'surger', 'erratic', 'surger', 'erratic'];
function fightPatternOf(sp) {
  return (sp && FIGHT_PATTERN_BY_INDEX[sp.index]) || 'gentle';
}

/* ---------- Móc chuẩn ----------
   Giật trong 0,35 giây từ lúc cắn = móc chuẩn: cá thường bắt đầu thêm
   8 điểm tiến độ và lực căng đẹp sẵn (thấy được ngay trên thanh), thủy
   quái chỉ thêm 3 để trận vẫn là trận dài. */
var PERFECT_HOOK = { window: 0.35, goodWindow: 0.75,
  progressBonus: 8, monsterProgressBonus: 3 };
function hookQuality(reaction) {
  var r = Math.max(0, +reaction || 0);
  var id = r <= PERFECT_HOOK.window ? 'perfect'
    : r <= PERFECT_HOOK.goodWindow ? 'good' : 'normal';
  return { id: id, perfect: id === 'perfect', reaction: r,
    name: id === 'perfect' ? 'Móc chuẩn!' : id === 'good' ? 'Giật nhanh' : 'Giật thường',
    progressBonus: id === 'perfect' ? PERFECT_HOOK.progressBonus : 0,
    monsterProgressBonus: id === 'perfect' ? PERFECT_HOOK.monsterProgressBonus : 0 };
}

/* ---------- Bảy thủy quái (v13 sáu con, v16 thêm Mạch Long) ----------
   Mỗi nơi một con, chỉ xuất hiện khi đúng HẾT điều kiện (nơi + vùng
   nước + giờ/thời tiết/sự kiện); sai một điều kiện là 0% thật, không
   pity, không bảo đảm. Đúng hết: 1,2-2,5% mỗi lượt câu tay tùy con;
   mồi xịn và ổ cá cộng nhẹ có trần +0,6 điểm phần trăm. Lưới 0% vì
   lưới không đi qua rollCatchCore.
   "Ban ngày" định nghĩa rõ: không đêm và không chạng vạng, tức 7:30-
   17:00 giờ trong game theo envAt (đêm <5:30 hoặc >=19:00, chạng vạng
   5:30-7:30 và 17:00-19:00). */
function isDaytime(env) { return !!(env && !env.night && !env.dusk); }
var MONSTERS = [
  { id: 'cu-tre', name: 'Cụ Trê Khổng Lồ', loc: 0, zone: 'far', tier: 0,
    chance: 0.025, need: { night: true, weather: 'mua' },
    conditionText: 'Ao Làng · nước xa · ban đêm · trời mưa',
    hint: 'Đêm mưa, quăng thật xa giữa ao. Râu nó dài hơn cả cần câu.',
    desc: 'Cụ trê già nhất ao, chỉ lên ăn khi mưa đêm làm đục nước.',
    sizeMin: 175, sizeMax: 265, requiredPower: 1.7, strength: 3.2,
    rewards: { coins: 9000, exp: 520, shells: 12 },
    trophy: { id: 'cup-cu-tre', name: 'Cúp Râu Cụ Trê' }, babyName: 'Trê Con' },
  { id: 'thuong-luong', name: 'Thuồng Luồng', loc: 1, zone: 'mid', tier: 1,
    chance: 0.022, need: { day: true, weather: 'may' },
    conditionText: 'Suối Trong · giữa nước · ban ngày · nhiều mây',
    hint: 'Ngày nhiều mây, giữa dòng suối. Nó trườn qua đá như một vệt dài.',
    desc: 'Thuồng luồng suối đá, dài ngoằng, chỉ ra khi mây che hết nắng.',
    sizeMin: 220, sizeMax: 330, requiredPower: 1.95, strength: 3.6,
    rewards: { coins: 15000, exp: 720, shells: 14 },
    trophy: { id: 'cup-thuong-luong', name: 'Cúp Vảy Thuồng Luồng' }, babyName: 'Luồng Con' },
  { id: 'sen-ma', name: 'Sen Ma', loc: 2, zone: 'mid', tier: 2,
    chance: 0.020, need: { night: true, weather: 'may' },
    conditionText: 'Hồ Sen · giữa nước · ban đêm · nhiều mây',
    hint: 'Đêm nhiều mây, giữa đầm sen. Hoa nào tự dưng trôi ngược gió là nó.',
    desc: 'Thủy quái đội hoa sen, lặng lẽ dưới lá sen những đêm không trăng.',
    sizeMin: 200, sizeMax: 305, requiredPower: 2.25, strength: 4.0,
    rewards: { coins: 26000, exp: 980, shells: 16 },
    trophy: { id: 'cup-sen-ma', name: 'Cúp Hoa Sen Ma' }, babyName: 'Sen Con' },
  { id: 'thuy-quai-song', name: 'Thủy Quái Sông Lớn', loc: 3, zone: 'far', tier: 3,
    chance: 0.018, need: { event: 'muaca' },
    conditionText: 'Sông Lớn · nước xa · đang Mưa Cá',
    hint: 'Chỉ lúc Mưa Cá, quăng xa nhất ra giữa sông. Cả đàn cá chạy là nó tới.',
    desc: 'Con quái của dòng sông rộng, theo đàn cá mà lên mỗi cơn mưa cá.',
    sizeMin: 340, sizeMax: 520, requiredPower: 2.65, strength: 4.6,
    rewards: { coins: 45000, exp: 1350, shells: 20 },
    trophy: { id: 'cup-thuy-quai-song', name: 'Cúp Sừng Sông Lớn' }, babyName: 'Quái Sông Con' },
  { id: 'ong-kinh', name: 'Ông Kình', loc: 4, zone: 'far', tier: 4,
    chance: 0.017, need: { night: true, weather: 'mua' },
    conditionText: 'Bờ Biển · nước xa · ban đêm · trời mưa',
    hint: 'Đêm mưa ngoài cầu cảng, quăng xa hết tay. Nghe tiếng phì nước là Ông.',
    desc: 'Ông Kình của biển đêm, to như một chiếc thuyền, hiền mà khỏe vô cùng.',
    sizeMin: 480, sizeMax: 760, requiredPower: 3.05, strength: 5.2,
    rewards: { coins: 70000, exp: 1850, shells: 24 },
    trophy: { id: 'cup-ong-kinh', name: 'Cúp Đuôi Ông Kình' }, babyName: 'Kình Con' },
  { id: 'nguyet-long', name: 'Nguyệt Long', loc: 5, zone: 'far', tier: 5,
    chance: 0.015, need: { event: 'trangtron' },
    conditionText: 'Hồ Trăng · nước xa · đang Trăng Tròn',
    hint: 'Trăng Tròn trên Hồ Trăng, nước xa nhất. Rồng chỉ xuống uống trăng thôi.',
    desc: 'Nguyệt Long xuống hồ mỗi đêm trăng tròn, vảy sáng như mặt nước.',
    sizeMin: 300, sizeMax: 470, requiredPower: 3.45, strength: 5.8,
    rewards: { coins: 120000, exp: 2700, shells: 30 },
    trophy: { id: 'cup-nguyet-long', name: 'Cúp Sừng Nguyệt Long' }, babyName: 'Long Con' },
  /* v16: khó hơn Nguyệt Long ở mọi trục thật — 1,2% gốc (trần bonus
     mồi+ổ cá vẫn +0,6 điểm % như sáu con cũ), bậc 6 nên vùng xanh hẹp
     hơn, requiredPower 4,1. Cần Ánh Trăng nâng hết (lực 4,62, tỉ lệ
     0,89) vẫn kham được nếu kéo khéo; Cần Mạch Tinh Thể nâng hết
     (5,46, tỉ lệ 0,75) đưa trận về đúng độ khó Nguyệt Long với đồ cũ.
     Trận không có rng như cũ: chơi đúng vùng xanh thì dây không tự đứt. */
  { id: 'mach-long', name: 'Mạch Long', loc: 6, zone: 'far', tier: 6,
    chance: 0.012, need: { night: true, weather: 'mua' },
    conditionLabels: { weather: 'Mưa ngoài hang — nước dâng' },
    conditionText: 'Hang Nước Ngầm · nước xa · ban đêm · mưa ngoài hang, nước dâng',
    hint: 'Đêm mưa ngoài núi, nước trong hang dâng lên thì quăng thật xa. Tinh thể nào tự sáng dưới mặt nước là sừng của nó.',
    desc: 'Rồng của mạch nước ngầm, chỉ theo con nước dâng mà lên trong những đêm mưa.',
    sizeMin: 360, sizeMax: 550, requiredPower: 4.1, strength: 6.4,
    rewards: { coins: 200000, exp: 3800, shells: 36 },
    trophy: { id: 'cup-mach-long', name: 'Cúp Sừng Mạch Long' }, babyName: 'Mạch Long Con' }
];
var MONSTER_BY_ID = {};
MONSTERS.forEach(function (m) { MONSTER_BY_ID[m.id] = m; });
var MONSTER_BONUS_CAP = 0.006;        // mồi xịn + ổ cá tối đa +0,6 điểm %
var MONSTER_STAGES = [
  { id: 'run', name: 'Lao ra xa!', at: 0, cycle: 6, burst: 3,
    pullMul: 1.05, progressMul: 0.9, decay: 0.16 },
  { id: 'dive', name: 'Lặn sâu', at: 25, cycle: 7.5, burst: 4,
    pullMul: 0.95, progressMul: 0.8, decay: 0.10 },
  { id: 'thrash', name: 'Quẫy mạnh!', at: 50, cycle: 4.6, burst: 2.3,
    pullMul: 1.2, progressMul: 0.95, decay: 0.20 },
  { id: 'feign', name: 'Giả vờ mệt...', at: 75, cycle: 0, burst: 0,
    pullMul: 0, progressMul: 1.2, decay: 0 },
  { id: 'final', name: 'Giật bất ngờ!', at: 87, cycle: 5, burst: 3,
    pullMul: 1.25, progressMul: 0.85, decay: 0.18 }
];
function monsterConditionParts(m, locIndex, env, zoneId) {
  env = env || {};
  var parts = [
    { id: 'loc', label: LOCATIONS[m.loc].name, ok: locIndex === m.loc },
    { id: 'zone', label: WATER_ZONES[m.zone].name, ok: zoneOf(zoneId).id === m.zone }
  ];
  if (m.need.night) parts.push({ id: 'night', label: 'Ban đêm', ok: !!env.night });
  if (m.need.day) parts.push({ id: 'day', label: 'Ban ngày', ok: isDaytime(env) });
  if (m.need.weather) parts.push({ id: 'weather',
    /* v16: nhãn riêng khi trời ngoài nơi câu mới là điều kiện thật
       (mưa ngoài hang), số/điều kiện vẫn đúng một chỗ này. */
    label: (m.conditionLabels && m.conditionLabels.weather) ||
      WEATHER_NAME[m.need.weather],
    ok: env.weather === m.need.weather });
  if (m.need.event) parts.push({ id: 'event',
    label: EVENT_INFO[m.need.event].name, ok: env.event === m.need.event });
  return parts;
}
/* V14 — thủy quái CÓ MẶT trong hồ hay không: đúng nơi + giờ/sự kiện +
   thời tiết, CHƯA tính vùng nước (vùng chỉ quyết định tỉ lệ cắn ở
   monsterChance). Đúng là chắc chắn có mặt để app vẽ nó bơi tầng sâu,
   không tung thêm phần trăm xuất hiện nào; sai một điều kiện trả null.
   Dùng đúng monsterConditionParts của v13 (trừ phần vùng) nên điều kiện
   nhìn thấy và điều kiện cắn không bao giờ lệch nhau. */
function monsterPresent(locIndex, env) {
  var m = MONSTERS.filter(function (x) { return x.loc === locIndex; })[0] || null;
  if (!m) return null;
  var parts = monsterConditionParts(m, locIndex, env, m.zone)
    .filter(function (p) { return p.id !== 'zone'; });
  return parts.every(function (p) { return p.ok; }) ? m : null;
}
/* Tỉ lệ thủy quái của đúng một lượt câu tay. Trả cả phần cộng để UI/test
   nói số thật; sai điều kiện thì chance đúng 0. */
function monsterChance(s, locIndex, env, zoneId, opts) {
  opts = opts || {};
  var m = MONSTERS.filter(function (x) { return x.loc === locIndex; })[0] || null;
  if (!m) return { monster: null, chance: 0, base: 0, baitBonus: 0,
    hotspotBonus: 0, conditions: [], met: false };
  var parts = monsterConditionParts(m, locIndex, env, zoneId);
  var met = parts.every(function (p) { return p.ok; });
  var bait = BAITS.filter(function (b) { return b.id === (opts.baitId || s.bait); })[0] || BAITS[0];
  var baitBonus = bait.rare * 0.006;              // Bụi Sao +0,30, Đóm Hang +0,384 điểm %
  var hotBonus = opts.hotspotHit ? 0.004 : 0;     // ổ cá: +0,40 điểm %
  var bonus = Math.min(MONSTER_BONUS_CAP, baitBonus + hotBonus);
  return { monster: m, monsterId: m.id, met: met, conditions: parts,
    base: m.chance, baitBonus: baitBonus, hotspotBonus: hotBonus,
    bonus: bonus, chance: met ? m.chance + bonus : 0 };
}
function makeMonsterResult(m, rng, zoneId) {
  var size = Math.round((m.sizeMin + Math.pow(rng(), 1.4) * (m.sizeMax - m.sizeMin)) * 10) / 10;
  return { type: 'monster', zone: zoneId || m.zone, monsterId: m.id,
    monster: m, name: m.name, loc: m.loc,
    fish: { sp: 'thuyquai-' + m.id, monsterId: m.id, monster: true,
      zone: zoneId || m.zone, size: size, kg: kgOf(size), variant: '',
      price: 0, exp: m.rewards.exp, growth: 0, name: '' } };
}

/* ---------- Ngoại hình ----------
   Id chốt với art; mặc định sở hữu sẵn. Chỉ là đồ đẹp: không chỉ số,
   không bắt buộc, giá xu hoặc vỏ sò ở mức vài buổi câu. */
var COSMETICS = [
  { id: 'ao-teal', slot: 'shirt', name: 'Áo Xanh Ngọc', price: 0, currency: 'coins', def: true },
  { id: 'ao-do', slot: 'shirt', name: 'Áo Đỏ Gạch', price: 1200, currency: 'coins' },
  { id: 'ao-vang', slot: 'shirt', name: 'Áo Vàng Nắng', price: 4500, currency: 'coins' },
  { id: 'ao-tim', slot: 'shirt', name: 'Áo Tím Chiều', price: 18, currency: 'shells' },
  { id: 'ao-hong', slot: 'shirt', name: 'Áo Hồng Sen', price: 12000, currency: 'coins' },
  { id: 'mu-rom', slot: 'hat', name: 'Mũ Rơm', price: 0, currency: 'coins', def: true },
  { id: 'mu-do', slot: 'hat', name: 'Mũ Đỏ', price: 900, currency: 'coins' },
  { id: 'mu-xanh', slot: 'hat', name: 'Mũ Xanh Biển', price: 3200, currency: 'coins' },
  { id: 'mu-tim', slot: 'hat', name: 'Mũ Tím Trăng', price: 15, currency: 'shells' },
  { id: 'meo-trong', slot: 'cat', name: 'Mochi Tự Nhiên', price: 0, currency: 'coins', def: true },
  { id: 'khan-do', slot: 'cat', name: 'Khăn Đỏ Cho Mochi', price: 1500, currency: 'coins' },
  { id: 'khan-xanh', slot: 'cat', name: 'Khăn Xanh Cho Mochi', price: 5200, currency: 'coins' },
  { id: 'vong-chuong', slot: 'cat', name: 'Vòng Chuông Mochi', price: 22, currency: 'shells' },
  { id: 'phao-go', slot: 'bobber', name: 'Phao Gỗ', price: 0, currency: 'coins', def: true },
  { id: 'phao-do', slot: 'bobber', name: 'Phao Đỏ', price: 700, currency: 'coins' },
  { id: 'phao-sen', slot: 'bobber', name: 'Phao Hoa Sen', price: 14, currency: 'shells' },
  { id: 'phao-trang', slot: 'bobber', name: 'Phao Ánh Trăng', price: 26, currency: 'shells' }
];
var COSMETIC_SLOTS = [
  { id: 'shirt', name: 'Áo' }, { id: 'hat', name: 'Mũ' },
  { id: 'cat', name: 'Mochi' }, { id: 'bobber', name: 'Phao' }
];
function cosmeticOf(id) {
  return COSMETICS.filter(function (x) { return x.id === id; })[0] || null;
}

/* ---------- Trạng thái v13 + dọn save ---------- */
function newV13() {
  return {
    castSeq: 0, resolvedCasts: [],
    streak: { clean: 0, best: 0, perfectTotal: 0 },
    hotspots: {}, hotspotNextAt: {},
    monsters: {}, trophies: [], pendingBabies: [],
    visitor: null,
    cosmetics: { owned: COSMETICS.filter(function (c) { return c.def; })
        .map(function (c) { return c.id; }),
      equipped: { shirt: 'ao-teal', hat: 'mu-rom', cat: 'meo-trong', bobber: 'phao-go' } },
    tankLayout: {},
    tankFeed: { until: 0, pelletsLeft: 0, foodPerPellet: 0 }
  };
}
function v13Int(x, lo, hi) {
  x = Math.floor(+x);
  return isFinite(x) ? clamp(x, lo, hi === undefined ? 1e9 : hi) : lo;
}
function v13of(s) {
  if (!s.v13 || typeof s.v13 !== 'object' || Array.isArray(s.v13)) s.v13 = newV13();
  var v = s.v13, d = newV13();
  Object.keys(d).forEach(function (k) { if (v[k] === undefined) v[k] = d[k]; });
  v.castSeq = v13Int(v.castSeq, 0);
  v.resolvedCasts = (Array.isArray(v.resolvedCasts) ? v.resolvedCasts : [])
    .filter(function (x) { return typeof x === 'string'; }).slice(-60);
  if (!v.streak || typeof v.streak !== 'object') v.streak = d.streak;
  v.streak.clean = v13Int(v.streak.clean, 0);
  v.streak.best = Math.max(v.streak.clean, v13Int(v.streak.best, 0));
  v.streak.perfectTotal = v13Int(v.streak.perfectTotal, 0);
  if (!v.hotspots || typeof v.hotspots !== 'object') v.hotspots = {};
  if (!v.hotspotNextAt || typeof v.hotspotNextAt !== 'object') v.hotspotNextAt = {};
  Object.keys(v.hotspots).forEach(function (k) {
    var h = v.hotspots[k];
    if (!h || typeof h !== 'object' || !LOCATIONS[+k] || !WATER_ZONES[h.zone] ||
        !isFinite(+h.x) || !isFinite(+h.expiresAt) || !(h.castsLeft > 0)) {
      delete v.hotspots[k]; return;
    }
    h.loc = +k; h.x = clamp(+h.x, 0, 1); h.y = clamp(isFinite(+h.y) ? +h.y : 0.5, 0, 1);
    h.radius = HOTSPOT.radius; h.castsLeft = v13Int(h.castsLeft, 1, HOTSPOT.castsMax);
  });
  if (!v.monsters || typeof v.monsters !== 'object') v.monsters = {};
  Object.keys(v.monsters).forEach(function (id) {
    if (!MONSTER_BY_ID[id] || !v.monsters[id] || typeof v.monsters[id] !== 'object') {
      delete v.monsters[id]; return;
    }
    var r = v.monsters[id];
    ['seen', 'caught', 'snapped', 'escaped'].forEach(function (k) { r[k] = v13Int(r[k], 0); });
    r.bestSize = isFinite(+r.bestSize) ? Math.max(0, +r.bestSize) : 0;
    r.fastest = isFinite(+r.fastest) && +r.fastest > 0 ? +r.fastest : 0;
    r.lastCaughtAt = v13Int(r.lastCaughtAt, 0, 9e15);
  });
  var trophyIds = MONSTERS.map(function (m) { return m.trophy.id; });
  v.trophies = (Array.isArray(v.trophies) ? v.trophies : []).filter(function (id, i, a) {
    return trophyIds.indexOf(id) >= 0 && a.indexOf(id) === i;
  });
  /* v13 QA: đã bắt được là chắc chắn có cúp — tự khôi phục nếu save
     thiếu (bản chụp/đồng bộ dở), không để sổ hiện Bắt 1 mà chưa có cúp. */
  MONSTERS.forEach(function (m) {
    if (v.monsters[m.id] && v.monsters[m.id].caught > 0 &&
        v.trophies.indexOf(m.trophy.id) < 0) v.trophies.push(m.trophy.id);
  });
  v.pendingBabies = (Array.isArray(v.pendingBabies) ? v.pendingBabies : [])
    .filter(function (p) {
      return p && MONSTER_BY_ID[p.monsterId] && p.fish && typeof p.fish === 'object';
    });
  if (v.visitor && (typeof v.visitor !== 'object' ||
      typeof v.visitor.date !== 'string' || !LOCATIONS[v.visitor.loc] ||
      ['order', 'gift'].indexOf(v.visitor.kind) < 0 ||
      (v.visitor.kind === 'order' && !SPECIES_BY_ID[v.visitor.sp]) ||
      !VILLAGE_FOLK[v.visitor.folk])) v.visitor = null;
  if (!v.cosmetics || typeof v.cosmetics !== 'object') v.cosmetics = d.cosmetics;
  v.cosmetics.owned = (Array.isArray(v.cosmetics.owned) ? v.cosmetics.owned : [])
    .filter(function (id, i, a) { return cosmeticOf(id) && a.indexOf(id) === i; });
  COSMETICS.forEach(function (c) {
    if (c.def && v.cosmetics.owned.indexOf(c.id) < 0) v.cosmetics.owned.push(c.id);
  });
  if (!v.cosmetics.equipped || typeof v.cosmetics.equipped !== 'object')
    v.cosmetics.equipped = {};
  COSMETIC_SLOTS.forEach(function (slot) {
    var c = cosmeticOf(v.cosmetics.equipped[slot.id]);
    if (!c || c.slot !== slot.id || v.cosmetics.owned.indexOf(c.id) < 0)
      v.cosmetics.equipped[slot.id] = d.cosmetics.equipped[slot.id];
  });
  if (!v.tankLayout || typeof v.tankLayout !== 'object') v.tankLayout = {};
  Object.keys(v.tankLayout).forEach(function (id) {
    var p = v.tankLayout[id];
    if (!layoutIdKnown(id) || !p || !isFinite(+p.x) || !isFinite(+p.y)) {
      delete v.tankLayout[id]; return;
    }
    v.tankLayout[id] = { x: clamp(+p.x, 0.04, 0.96), y: clamp(+p.y, 0.10, 0.96) };
  });
  if (!v.tankFeed || typeof v.tankFeed !== 'object') v.tankFeed = d.tankFeed;
  v.tankFeed.until = v13Int(v.tankFeed.until, 0, 9e15);
  v.tankFeed.pelletsLeft = v13Int(v.tankFeed.pelletsLeft, 0, 6);
  v.tankFeed.foodPerPellet = isFinite(+v.tankFeed.foodPerPellet)
    ? clamp(+v.tankFeed.foodPerPellet, 0, 55) : 0;
  return v;
}
function monsterRecordOf(s, id) {
  var v = v13of(s);
  if (!v.monsters[id]) v.monsters[id] = { seen: 0, caught: 0, snapped: 0,
    escaped: 0, bestSize: 0, fastest: 0, lastCaughtAt: 0 };
  return v.monsters[id];
}

/* ---------- Ổ cá động: xuất hiện / trúng / tan ----------
   App gọi ensureHotspot mỗi khung cũng được: chỉ tung xúc xắc khi tới
   giờ kiểm tra (mỗi ~1 phút, 50%), ổ sống 5 phút hoặc 3-5 lượt phao
   trúng rồi tan và nghỉ 2,5 phút — không farm vô hạn. Tọa độ chuẩn hóa:
   x 0..1 trên dải quăng (cùng hệ với zoneForX), y 0..1 trong mặt nước. */
function peekHotspot(s, locIndex, now) {
  var v = v13of(s), h = v.hotspots[locIndex];
  if (!h) return null;
  if (now !== undefined && (now >= h.expiresAt || h.castsLeft <= 0)) {
    delete v.hotspots[locIndex];
    v.hotspotNextAt[locIndex] = h.expiresAt + HOTSPOT.cooldownMs;
    return null;
  }
  return h;
}
function ensureHotspot(s, locIndex, now, rng) {
  rng = rng || Math.random; now = now === undefined ? s.lastTick : now;
  var v = v13of(s), h = peekHotspot(s, locIndex, now);
  if (h) return h;
  if (now < (v.hotspotNextAt[locIndex] || 0)) return null;
  if (rng() >= HOTSPOT.spawnChance) {
    v.hotspotNextAt[locIndex] = now + HOTSPOT.checkMs;
    return null;
  }
  var r = rng();
  var zone = r < 0.25 ? 'near' : r < 0.65 ? 'mid' : 'far';
  var z = WATER_ZONES[zone];
  var margin = 0.06;
  h = { id: 'hot-' + locIndex + '-' + now, loc: locIndex, zone: zone,
    x: Math.round((z.xLo + margin + rng() * (z.xHi - z.xLo - margin * 2)) * 1000) / 1000,
    y: Math.round((0.3 + rng() * 0.45) * 1000) / 1000,
    radius: HOTSPOT.radius,
    castsLeft: HOTSPOT.castsMin +
      Math.floor(rng() * (HOTSPOT.castsMax - HOTSPOT.castsMin + 1)),
    spawnedAt: now, expiresAt: now + HOTSPOT.lifeMs };
  v.hotspots[locIndex] = h;
  return h;
}
/* point: { x, y?, zone? }. Có x thì xét khoảng cách thật (y chỉ xét khi
   app truyền); không có x thì đành xét trùng vùng. */
function isHotspotHit(h, point) {
  if (!h || !point) return false;
  if (point.x === undefined || point.x === null)
    return zoneOf(point.zone).id === h.zone;
  /* v13 QA: người chơi CHỈ điều khiển lực/x (phao luôn rơi một đường
     mặt nước), y của ổ chỉ để vẽ bọt — xét y là phạt thứ không ai
     điều khiển được. Đúng x trong bán kính là trúng, bất kể y. */
  return Math.abs(clamp(+point.x, 0, 1) - h.x) <= h.radius;
}
function hotspotInfo(s, locIndex, now) {
  var h = peekHotspot(s, locIndex, now);
  if (!h) return null;
  return { hotspot: h, id: h.id, loc: h.loc, zone: h.zone,
    zoneName: WATER_ZONES[h.zone].name, x: h.x, y: h.y, radius: h.radius,
    castsLeft: h.castsLeft, expiresAt: h.expiresAt,
    secondsLeft: now === undefined ? null : Math.max(0, (h.expiresAt - now) / 1000),
    text: 'Ổ cá ở ' + WATER_ZONES[h.zone].name.toLowerCase() +
      ' — quăng trúng bọt nước, còn ' + h.castsLeft + ' lượt' };
}

/* ---------- Chuẩn bị lượt câu: bóng cá thật ----------
   prepareCast gọi ĐÚNG MỘT LẦN lúc phao rơi xuống nước. Kết quả (cá
   đúng loài/cỡ/biến thể, thủy quái, rác, kho báu) cố định từ lúc đó để
   app vẽ bóng; lúc giật chỉ đọc cast.result, không roll lại.

   Trừ chác, ghi rõ để không mất/trừ hai lần:
   - Mồi: app giữ hành vi cũ, useBait() lúc quăng. App phải chụp baitId
     TRƯỚC useBait (viên mồi cuối dùng xong là s.bait tự về giun) rồi
     truyền opts.baitId; logic tính tỉ lệ theo đúng viên mồi đã quăng.
   - Buff xưởng: chỉ GIỮ CHỖ (cast.reserved) lúc chuẩn bị. Cá cắn thật
     thì commitCastBite trừ đúng một lần; thu cần trước khi cắn thì
     rollbackCast, buff còn nguyên. Manh mối chỉ ghi khi cá lên bờ.
   - Ổ cá: phao trúng là tính một lượt của ổ ngay lúc phao rơi (kể cả
     sau đó thu cần), không thì quăng-thu lặp lại là farm ổ vô hạn.
   opts: { loc, env, rng, now, quality, zone, power, x, y, baitId,
           hotspot (object|null, mặc định ổ đang có), hotspotHit (bool) } */
function shadowOf(result) {
  if (result.type === 'monster')
    return { kind: 'monster', monsterId: result.monsterId, sp: result.fish.sp,
      size: result.fish.size, variant: '',
      scale: clamp(result.fish.size / 150, 1.2, 3.4) };
  if (result.type === 'fish') {
    var sp = SPECIES_BY_ID[result.fish.sp];
    return { kind: 'fish', monsterId: '', sp: result.fish.sp,
      size: result.fish.size, variant: result.fish.variant || '',
      rarity: sp ? sp.rarity : 0, pattern: fightPatternOf(sp),
      scale: clamp(result.fish.size / 55, 0.32, 2.6) };
  }
  return { kind: result.type, monsterId: '', sp: '', size: 0, variant: '',
    scale: 0.5 };
}
function prepareCast(s, opts) {
  opts = opts || {};
  var rng = opts.rng || Math.random;
  var now = opts.now === undefined ? s.lastTick : opts.now;
  var loc = opts.loc === undefined ? s.loc : opts.loc;
  var env = opts.env || envAt(now);
  var zone = opts.zone ? zoneOf(opts.zone).id
    : opts.x !== undefined ? zoneForX(opts.x)
    : opts.power !== undefined ? zoneForPower(opts.power) : 'mid';
  var v = v13of(s);
  var hot = opts.hotspot !== undefined ? opts.hotspot : peekHotspot(s, loc, now);
  var hit = opts.hotspotHit !== undefined ? !!opts.hotspotHit
    : isHotspotHit(hot, { x: opts.x, y: opts.y, zone: zone });
  var hotSnap = null;
  if (hit && hot) {
    hot.castsLeft--;
    hotSnap = { id: hot.id, loc: loc, zone: hot.zone, x: hot.x, y: hot.y,
      castsLeft: Math.max(0, hot.castsLeft), gone: hot.castsLeft <= 0 };
    if (hot.castsLeft <= 0 && v.hotspots[loc] === hot) {
      delete v.hotspots[loc];
      v.hotspotNextAt[loc] = now + HOTSPOT.cooldownMs;
    }
  }
  var baitId = validBaitId(s, opts.baitId);
  var flags = buffFlagsOf(s);
  /* Tính trong đúng ngữ cảnh mồi/nơi của lượt này (đồng bộ, khôi phục
     ngay): gear() và biteDelay đọc s.bait/s.loc. */
  var oldBait = s.bait, oldLoc = s.loc, result, delay;
  s.bait = baitId; s.loc = loc;
  try {
    result = rollCatchCore(s, loc, env, rng, opts.quality || 0,
      { zone: zone, hotspotHit: hit, buffs: flags, monsters: true, baitId: baitId });
    delay = biteDelay(s, env, rng, opts.quality || 0, { zone: zone, hotspotHit: hit });
  } finally { s.bait = oldBait; s.loc = oldLoc; }
  return { id: 'cast-' + (++v.castSeq), loc: loc, env: env, zone: zone,
    quality: opts.quality || 0, x: opts.x === undefined ? null : clamp(+opts.x, 0, 1),
    y: opts.y === undefined ? null : clamp(+opts.y, 0, 1), baitId: baitId,
    hotspotHit: hit, hotspot: hotSnap, biteDelay: delay,
    result: result, shadow: shadowOf(result), reserved: flags,
    committed: false, rolledBack: false, resolved: false, hook: null,
    createdAt: now };
}
function validBaitId(s, id) {
  return BAITS.some(function (b) { return b.id === id; }) ? id : s.bait;
}
/* Cá cắn thật: trừ buff đã giữ chỗ đúng một lần, ghi "đã gặp" thủy quái.
   Gọi lại (khung hình lặp, popup) chỉ trả duplicate. */
function commitCastBite(s, cast, now) {
  if (!cast || cast.rolledBack) return { ok: false, why: 'Lượt câu này đã thu cần' };
  if (cast.committed) return { ok: true, duplicate: true, cast: cast };
  cast.committed = true;
  cast.buffsUsed = consumeCastBuffs(s, cast.reserved, cast.result.type);
  if (cast.result.type === 'monster')
    monsterRecordOf(s, cast.result.monsterId).seen++;
  return { ok: true, duplicate: false, cast: cast, buffsUsed: cast.buffsUsed };
}
/* Thu cần trước khi cắn: buff còn nguyên (ổ cá đã tính lượt lúc phao
   rơi, mồi đã trừ lúc quăng như cũ). Đã cắn rồi thì không rollback được. */
function rollbackCast(s, cast) {
  if (!cast) return { ok: false, why: 'Không có lượt câu' };
  if (cast.committed) return { ok: false, why: 'Cá cắn rồi, không thu lại được nữa' };
  cast.rolledBack = true;
  return { ok: true, cast: cast, buffsKept: cast.reserved };
}
/* App báo thời gian phản ứng (giây từ lúc cắn tới lúc giật) đúng một lần */
function noteHook(s, cast, reaction) {
  if (!cast) return hookQuality(reaction);
  if (cast.hook) return Object.assign({ duplicate: true }, cast.hook);
  cast.hook = hookQuality(reaction);
  if (cast.hook.perfect) v13of(s).streak.perfectTotal++;
  return cast.hook;
}
function streakInfo(s) {
  var st = v13of(s).streak;
  return { clean: st.clean, best: st.best, perfectTotal: st.perfectTotal,
    nextMilestone: (Math.floor(st.clean / 5) + 1) * 5 };
}
function streakReward(streak, locIndex) {
  var pm = LOCATIONS[locIndex] ? LOCATIONS[locIndex].priceMul : 1;
  return { streak: streak, coins: Math.round((60 + streak * 8) * pm),
    exp: 20 + streak * 2,
    shells: streak % 20 === 0 ? 2 : streak % 10 === 0 ? 1 : 0 };
}
function monsterBabyFish(m, now) {
  return { sp: 'thuyquai-' + m.id + '-con', monsterId: m.id, monsterBaby: true,
    size: Math.round(m.sizeMin * 0.22 * 10) / 10,
    kg: kgOf(Math.round(m.sizeMin * 0.22 * 10) / 10), variant: '',
    price: Math.round(1800 * LOCATIONS[m.loc].priceMul), exp: 0,
    growth: 0, name: m.babyName, bornAt: now || 0 };
}
function hasMonsterBaby(s, id) {
  return s.tank.fish.some(function (f) { return f.monsterBaby && f.monsterId === id; }) ||
    v13of(s).pendingBabies.some(function (p) { return p.monsterId === id; });
}
/* Chốt kết quả một lượt ĐÚNG MỘT LẦN (id lượt nằm trong save nên tải
   lại/popup gọi lại cũng không cộng trùng).
   outcome: 'caught' | 'snapped' | 'escaped' | 'missed' (cắn mà không
   giật kịp) | 'retrieved'. Rác/kho báu cứ báo 'caught', logic tự hiểu
   theo cast.result.type và KHÔNG cộng xu/EXP của chúng (applyCatch cũ
   của app làm việc đó). Cá thường cũng vậy: sổ/giỏ/EXP cá là việc cũ.
   Hàm này chỉ lo: chuỗi sạch + thưởng mốc, và toàn bộ thủy quái (sổ,
   xu/EXP/vỏ sò, cúp, con con/chờ nhận) — app không cộng lại phần đó.
   opts: { now, fight } (fight để ghi kỷ lục thời gian thủy quái). */
function resolveCastOutcome(s, cast, outcome, opts) {
  opts = opts || {};
  var now = opts.now === undefined ? s.lastTick : opts.now;
  var v = v13of(s);
  if (!cast || !cast.id || !cast.result)
    return { ok: false, why: 'Không có lượt câu', streak: streakInfo(s) };
  if (cast.resolved || v.resolvedCasts.indexOf(cast.id) >= 0)
    return { ok: false, duplicate: true, why: 'Lượt này chốt rồi',
      streak: streakInfo(s), monster: null, milestone: null, levelUps: 0 };
  if (outcome === 'retrieved') {
    var rb = rollbackCast(s, cast);
    if (rb.ok) {
      cast.resolved = true;
      v.resolvedCasts = v.resolvedCasts.concat(cast.id).slice(-60);
    }
    return { ok: rb.ok, retrieved: true, streak: streakInfo(s),
      monster: null, milestone: null, levelUps: 0 };
  }
  if (!cast.committed) commitCastBite(s, cast, now);   // cắn rồi mới có kết quả
  cast.resolved = true;
  v.resolvedCasts = v.resolvedCasts.concat(cast.id).slice(-60);
  var type = cast.result.type, levelUps = 0, milestone = null, monster = null;
  var clean = outcome === 'caught' && (type === 'fish' || type === 'monster');
  if (clean) {
    v.streak.clean++;
    v.streak.best = Math.max(v.streak.best, v.streak.clean);
    if (v.streak.clean % 5 === 0) {
      milestone = streakReward(v.streak.clean, cast.loc);
      addCoins(s, milestone.coins); addShells(s, milestone.shells);
      levelUps += addExp(s, milestone.exp);
    }
  } else if (['snapped', 'escaped', 'missed'].indexOf(outcome) >= 0) {
    v.streak.clean = 0;                    // hụt/đứt/thoát chỉ mất chuỗi
  }                                        // rác/kho báu: chuỗi đứng yên
  if (type === 'monster') {
    var m = MONSTER_BY_ID[cast.result.monsterId];
    var rec = monsterRecordOf(s, m.id);
    if (outcome === 'caught') {
      var first = rec.caught === 0;
      rec.caught++;
      rec.bestSize = Math.max(rec.bestSize, cast.result.fish.size);
      var secs = opts.fight && opts.fight.time ? Math.round(opts.fight.time * 10) / 10 : 0;
      if (secs && (!rec.fastest || secs < rec.fastest)) rec.fastest = secs;
      rec.lastCaughtAt = now;
      var coins = first ? m.rewards.coins : Math.round(m.rewards.coins * 0.4);
      var exp = first ? m.rewards.exp : Math.round(m.rewards.exp * 0.5);
      var shells = first ? m.rewards.shells : Math.ceil(m.rewards.shells * 0.25);
      var trophy = null;
      if (v.trophies.indexOf(m.trophy.id) < 0) { v.trophies.push(m.trophy.id); trophy = m.trophy; }
      /* Con con: mỗi thủy quái một con. Bể đầy thì nằm ở hàng chờ nhận,
         không bao giờ mất im lặng; đã có con rồi thì bắt lại được thêm
         xu thay vì con thứ hai. */
      var baby = null, pending = null, babyCoins = 0;
      if (hasMonsterBaby(s, m.id)) babyCoins = Math.round(m.rewards.coins * 0.15);
      else if (s.tank.fish.length < tankCap(s.tank.level)) {
        baby = monsterBabyFish(m, now); s.tank.fish.push(baby);
      } else {
        pending = { monsterId: m.id, fish: monsterBabyFish(m, now), at: now };
        v.pendingBabies.push(pending);
      }
      addCoins(s, coins + babyCoins); addShells(s, shells);
      levelUps += addExp(s, exp);
      bump(s, 'monster');
      monster = { monsterId: m.id, monster: m, outcome: 'caught', first: first,
        size: cast.result.fish.size, kg: cast.result.fish.kg, seconds: secs,
        coins: coins + babyCoins, exp: exp, shells: shells, trophy: trophy,
        baby: baby, pendingBaby: pending, record: rec };
    } else {
      if (outcome === 'snapped') rec.snapped++; else rec.escaped++;
      monster = { monsterId: m.id, monster: m, outcome: outcome,
        size: cast.result.fish.size, record: rec };
    }
  }
  return { ok: true, duplicate: false, outcome: outcome, type: type,
    streak: streakInfo(s), milestone: milestone, monster: monster,
    levelUps: levelUps };
}
function claimPendingMonsterBaby(s, monsterId) {
  var v = v13of(s);
  var i = monsterId
    ? v.pendingBabies.findIndex(function (p) { return p.monsterId === monsterId; })
    : (v.pendingBabies.length ? 0 : -1);
  if (i < 0) return { ok: false, why: 'Không có thủy quái con nào đang chờ' };
  if (s.tank.fish.length >= tankCap(s.tank.level))
    return { ok: false, why: 'Bể đầy rồi — nâng bể hoặc dọn một chỗ nhé',
      pending: v.pendingBabies[i] };
  var p = v.pendingBabies.splice(i, 1)[0];
  s.tank.fish.push(p.fish);
  return { ok: true, fish: p.fish, monsterId: p.monsterId,
    monster: MONSTER_BY_ID[p.monsterId], pendingLeft: v.pendingBabies.length };
}
/* Sổ thủy quái cho UI: điều kiện đúng nguyên văn, gặp/bắt/đứt/thoát,
   kỷ lục, cúp, con con, và đồ hiện tại có kham nổi không. */
function monsterBook(s, env) {
  var v = v13of(s), g = gear(s);
  return MONSTERS.map(function (m) {
    var rec = v.monsters[m.id] || { seen: 0, caught: 0, snapped: 0, escaped: 0,
      bestSize: 0, fastest: 0, lastCaughtAt: 0 };
    var ratio = m.requiredPower / Math.max(0.2, g.power);
    return { monster: m, id: m.id, name: m.name, loc: m.loc,
      location: LOCATIONS[m.loc], zone: m.zone, zoneName: WATER_ZONES[m.zone].name,
      unlocked: locUnlocked(s, m.loc), chance: m.chance,
      conditionText: m.conditionText, hint: m.hint, desc: m.desc,
      conditionsNow: env ? monsterConditionParts(m, s.loc, env, m.zone) : null,
      record: rec, seen: rec.seen, caught: rec.caught, snapped: rec.snapped,
      escaped: rec.escaped, bestSize: rec.bestSize, fastest: rec.fastest,
      trophy: m.trophy, trophyOwned: v.trophies.indexOf(m.trophy.id) >= 0,
      babyInTank: s.tank.fish.some(function (f) {
        return f.monsterBaby && f.monsterId === m.id; }),
      babyPending: v.pendingBabies.some(function (p) { return p.monsterId === m.id; }),
      requiredPower: m.requiredPower, playerPower: Math.round(g.power * 100) / 100,
      gearVerdict: ratio > 1.35 ? 'weak' : ratio > 0.95 ? 'risky'
        : ratio > 0.62 ? 'fit' : 'strong',
      gearText: ratio > 1.35 ? 'Đồ hiện tại gần như chắc đứt dây'
        : ratio > 0.95 ? 'Đồ hiện tại hơi đuối, kéo phải thật khéo'
        : ratio > 0.62 ? 'Đồ hiện tại kham được' : 'Đồ hiện tại dư sức' };
  });
}
/* Một chỗ để app hỏi bất kỳ con nào trong bể là gì, bán/giống được không.
   Thủy quái con: KHÔNG bán, KHÔNG nhân giống (breedPairs tự bỏ qua vì
   không phải loài trong sổ), vẫn ăn/lớn/sinh xu bể/điểm triển lãm như cá. */
function tankFishInfo(f) {
  if (!f) return null;
  if (f.monsterBaby && MONSTER_BY_ID[f.monsterId]) {
    var m = MONSTER_BY_ID[f.monsterId];
    return { kind: 'monsterBaby', fish: f, sp: f.sp, monsterId: m.id, monster: m,
      species: null, speciesName: m.babyName, name: f.name || m.babyName,
      loc: m.loc, canSell: false, canBreed: false,
      sellWhy: 'Thủy quái con là con cưng, không bán được' };
  }
  var sp = SPECIES_BY_ID[f.sp] || null;
  return { kind: 'fish', fish: f, sp: f.sp, monsterId: '', monster: null,
    species: sp, speciesName: sp ? sp.name : f.sp,
    name: f.name || (sp ? sp.name : f.sp), loc: sp ? sp.loc : 0,
    canSell: !!sp, canBreed: !!sp, sellWhy: '' };
}

/* ---------- NPC ghé cầu mỗi ngày ----------
   Mỗi ngày thật một người trong VILLAGE_FOLK ghé một nơi đã mở, xác định
   theo ngày (sinh một lần rồi lưu, mở lại game vẫn đúng người đó; lên
   cấp giữa ngày không đổi khách). Hoặc đơn đặc biệt giao bằng cá thật
   trong giỏ (loài Thường/Khá của nơi đó), hoặc món quà nhỏ — và luôn
   kèm manh mối thủy quái của nơi đang ghé, đúng điều kiện nguyên văn.
   Xong là xong trong ngày, không nhận lặp; bỏ một ngày không phạt gì. */
function ensureDailyVisitor(s, now) {
  now = now === undefined ? s.lastTick : now;
  var v = v13of(s), key = dateKey(now);
  if (v.visitor && v.visitor.date === key) return v.visitor;
  var seed = 0;
  ('visitor-' + key).split('').forEach(function (c) {
    seed = (seed * 31 + c.charCodeAt(0)) % 2147483647;
  });
  var rng = seededRng(seed);
  /* v16: người làng không xuống hang sâu mỗi ngày — NPC chỉ ghé các
     nơi trên mặt đất đã mở. Manh mối Mạch Long nằm trong sổ thủy quái
     và chuyện trời ở hang; đơn làng/tuần/manh mối vẫn kéo vào hang. */
  var open = unlockedLocs(s).filter(function (i) {
    return LOCATIONS[i].kind !== 'cave';
  });
  var loc = rng() < 0.5 ? open[open.length - 1]
    : open[Math.floor(rng() * open.length) % open.length];
  var folk = Math.floor(rng() * VILLAGE_FOLK.length) % VILLAGE_FOLK.length;
  var out = { date: key, folk: folk, loc: loc, done: false,
    greeting: Math.floor(rng() * 2) % 2 };
  if (rng() < 0.58) {
    var pool = SPECIES.filter(function (sp) { return sp.loc === loc && sp.rarity <= 1; });
    var sp = pool[Math.floor(rng() * pool.length) % pool.length];
    out.kind = 'order'; out.sp = sp.id; out.qty = 2 + (rng() < 0.4 ? 1 : 0);
    out.coins = Math.round(expectedFishPrice(loc, sp.rarity) * out.qty * 2.4 +
      120 * LOCATIONS[loc].priceMul);
    out.shells = 3; out.exp = 60 + loc * 25;
  } else {
    out.kind = 'gift';
    var r = rng(), pm = questScale(s).coins;   // v16: quà theo nơi cao nhất thật, kể cả hang
    if (r < 0.45) { out.giftKind = 'coins'; out.coins = Math.round((140 + rng() * 120) * pm); }
    else if (r < 0.7) { out.giftKind = 'shells'; out.shells = 3; }
    else {
      out.giftKind = 'bait';
      out.baitId = ['tom', 'sau', 'gia'][Math.min(2, Math.floor(loc / 2))];
      out.baitN = 10;
    }
    out.exp = 25 + loc * 10;
  }
  v.visitor = out;
  return out;
}
function dailyVisitorInfo(s, now) {
  var vis = ensureDailyVisitor(s, now);
  var folk = VILLAGE_FOLK[vis.folk];
  var m = MONSTERS.filter(function (x) { return x.loc === vis.loc; })[0];
  var order = null, gift = null, lines = [folk.greetings[vis.greeting] || folk.greetings[0]];
  if (vis.kind === 'order') {
    var sp = SPECIES_BY_ID[vis.sp];
    var have = s.basket.filter(function (f) { return f.sp === vis.sp; }).length;
    order = { sp: vis.sp, species: sp, qty: vis.qty, have: Math.min(have, vis.qty),
      total: have, ready: have >= vis.qty && !vis.done,
      reward: { coins: vis.coins, shells: vis.shells, exp: vis.exp } };
    lines.push(vis.done ? 'Cá tươi lắm, cảm ơn cần thủ nhé!'
      : 'Hôm nay cần ' + vis.qty + ' con ' + sp.name + ' ở ' + LOCATIONS[vis.loc].name +
        ', có thì giao ngay tại cầu nhé.');
  } else {
    gift = { kind: vis.giftKind, coins: vis.coins || 0, shells: vis.shells || 0,
      baitId: vis.baitId || '', baitN: vis.baitN || 0, exp: vis.exp,
      bait: vis.baitId ? BAITS.filter(function (b) { return b.id === vis.baitId; })[0] : null };
    lines.push(vis.done ? 'Quà nhỏ thôi, câu vui nhé!'
      : 'Ghé cầu chơi, có món quà nhỏ cho cần thủ đây.');
  }
  lines.push('Nghe nói ' + m.name + ' chỉ ra ở ' + m.conditionText + '. ' + m.hint);
  return { visitor: vis, date: vis.date, folk: folk, name: folk.name,
    portrait: folk.portrait, loc: vis.loc, location: LOCATIONS[vis.loc],
    kind: vis.kind, done: !!vis.done, dialogue: lines,
    hint: { monsterId: m.id, monsterName: m.name, monster: m,
      conditionText: m.conditionText, text: lines[lines.length - 1] },
    order: order, gift: gift,
    actionable: !vis.done && (vis.kind === 'gift' || (order && order.ready)) };
}
function claimVisitorGift(s, now) {
  var info = dailyVisitorInfo(s, now);
  if (info.kind !== 'gift') return { ok: false, why: 'Hôm nay khách nhờ câu cá, không có quà' };
  if (info.done) return { ok: false, why: 'Nhận quà hôm nay rồi, mai lại có người ghé' };
  info.visitor.done = true;
  var g = info.gift;
  if (g.coins) addCoins(s, g.coins);
  if (g.shells) addShells(s, g.shells);
  if (g.baitId) s.baits[g.baitId] = (s.baits[g.baitId] || 0) + g.baitN;
  var ups = addExp(s, g.exp);
  return { ok: true, gift: g, coins: g.coins, shells: g.shells,
    baitId: g.baitId, baitN: g.baitN, exp: g.exp, levelUps: ups, info: dailyVisitorInfo(s, now) };
}
function deliverVisitorOrder(s, now) {
  var info = dailyVisitorInfo(s, now);
  if (info.kind !== 'order') return { ok: false, why: 'Hôm nay khách không đặt cá' };
  if (info.done) return { ok: false, why: 'Đơn hôm nay giao rồi, mai lại có người ghé' };
  if (!info.order.ready)
    return { ok: false, why: 'Chưa đủ cá: cần ' + info.order.qty + ' con ' +
      info.order.species.name + ', giỏ có ' + info.order.total, info: info };
  /* Giao con thường/rẻ trước, cùng luật đơn làng: không nuốt cá biến thể */
  var idx = [];
  s.basket.forEach(function (f, i) { if (f.sp === info.order.sp) idx.push(i); });
  idx.sort(function (a, b) {
    return (!!s.basket[a].variant - !!s.basket[b].variant) ||
      baseSellPrice(s, s.basket[a]) - baseSellPrice(s, s.basket[b]);
  });
  var chosen = idx.slice(0, info.order.qty).sort(function (a, b) { return b - a; });
  var fish = chosen.map(function (i) { return s.basket.splice(i, 1)[0]; });
  info.visitor.done = true;
  addCoins(s, info.order.reward.coins); addShells(s, info.order.reward.shells);
  var ups = addExp(s, info.order.reward.exp);
  bump(s, 'visitor');
  return { ok: true, fish: fish, coins: info.order.reward.coins,
    shells: info.order.reward.shells, exp: info.order.reward.exp,
    levelUps: ups, info: dailyVisitorInfo(s, now) };
}

/* ---------- Ngoại hình: mua / mặc ---------- */
function cosmeticsList(s, slot) {
  var v = v13of(s);
  return COSMETICS.filter(function (c) { return !slot || c.slot === slot; })
    .map(function (c) {
      var owned = v.cosmetics.owned.indexOf(c.id) >= 0;
      var have = c.currency === 'shells' ? v8of(s).shells : s.coins;
      return { item: c, id: c.id, slot: c.slot, name: c.name, price: c.price,
        currency: c.currency, owned: owned,
        equipped: v.cosmetics.equipped[c.slot] === c.id,
        affordable: owned || have >= c.price };
    });
}
function equippedCosmetics(s) {
  var eq = v13of(s).cosmetics.equipped, out = {};
  COSMETIC_SLOTS.forEach(function (slot) { out[slot.id] = eq[slot.id]; });
  return out;
}
function buyCosmetic(s, id) {
  var v = v13of(s), c = cosmeticOf(id);
  if (!c) return { ok: false, why: 'Không có món này' };
  if (v.cosmetics.owned.indexOf(id) >= 0) return equipCosmetic(s, id);
  if (c.currency === 'shells') {
    if (v8of(s).shells < c.price)
      return { ok: false, why: 'Chưa đủ vỏ sò', need: c.price, have: v8of(s).shells };
    v8of(s).shells -= c.price;
  } else {
    if (s.coins < c.price)
      return { ok: false, why: 'Chưa đủ xu', need: c.price, have: s.coins };
    s.coins -= c.price;
  }
  v.cosmetics.owned.push(id);
  v.cosmetics.equipped[c.slot] = id;          // mua là mặc luôn
  return { ok: true, item: c, bought: true, equipped: equippedCosmetics(s) };
}
function equipCosmetic(s, id) {
  var v = v13of(s), c = cosmeticOf(id);
  if (!c) return { ok: false, why: 'Không có món này' };
  if (v.cosmetics.owned.indexOf(id) < 0) return { ok: false, why: 'Chưa có món này' };
  v.cosmetics.equipped[c.slot] = id;
  return { ok: true, item: c, bought: false, equipped: equippedCosmetics(s) };
}

/* ---------- Bể v13: vị trí kéo thả, tên tự gõ, cho ăn tương tác ---------- */
function layoutIdKnown(id) {
  return !!decorOf(id) || MONSTERS.some(function (m) { return m.trophy.id === id; });
}
/* Vị trí chuẩn hóa trong bể (x 0,04-0,96, y 0,10-0,96; tâm món đồ).
   Chưa kéo bao giờ thì decorPosition trả null để app dùng bố cục mặc
   định của nó; kéo rồi là lưu trong save. Cúp thủy quái kéo được như
   trang trí thường. */
function setDecorPosition(s, id, x, y) {
  if (!layoutIdKnown(id)) return { ok: false, why: 'Không có món trang trí này' };
  if (!isFinite(+x) || !isFinite(+y)) return { ok: false, why: 'Vị trí không hợp lệ' };
  var p = { x: clamp(+x, 0.04, 0.96), y: clamp(+y, 0.10, 0.96) };
  v13of(s).tankLayout[id] = p;
  return { ok: true, id: id, position: p };
}
function decorPosition(s, id) {
  var p = v13of(s).tankLayout[id];
  return p ? { x: p.x, y: p.y } : null;
}
function decorPositions(s) {
  var out = {}, layout = v13of(s).tankLayout;
  Object.keys(layout).forEach(function (id) { out[id] = { x: layout[id].x, y: layout[id].y }; });
  return out;
}
function resetDecorPositions(s, id) {
  var v = v13of(s);
  if (id) { delete v.tankLayout[id]; return { ok: true, id: id }; }
  v.tankLayout = {};
  return { ok: true, id: null };
}
/* Tên cá tự gõ: tiếng Việt có dấu giữ nguyên (chuẩn hóa NFC), bỏ ký tự
   điều khiển, gộp khoảng trắng, tối đa 18 ký tự. Tên ngẫu nhiên cũ
   (renameFish) giữ nguyên. */
function cleanFishName(name) {
  var t = String(name === undefined || name === null ? '' : name);
  if (t.normalize) t = t.normalize('NFC');
  t = t.replace(/[\u0000-\u001F\u007F<>]/g, '').replace(/\s+/g, ' ').trim();
  return Array.from(t).slice(0, 18).join('').trim();
}
function setFishName(s, i, name) {
  var f = s.tank.fish[i];
  if (!f) return { ok: false, why: 'Không có con cá này trong bể' };
  var clean = cleanFishName(name);
  if (!clean) return { ok: false, why: 'Tên trống rồi, gõ vài chữ nhé' };
  f.name = clean;
  return { ok: true, name: clean, fish: f };
}
/* Cho ăn tương tác: đúng giá và đúng lượng của feedTank cũ (20 xu,
   no +55), chỉ chia thành 6 viên người chơi tự thả trong 30 giây.
   Bỏ dở/hết giờ thì phần còn lại tự vào bể, không mất xu oan; nhiệm vụ
   cho ăn đếm một lần lúc bắt đầu. */
var TANK_FEED = { coins: 20, food: 55, pellets: 6, sessionMs: 30000 };
function finishTankFeeding(s) {
  var f = v13of(s).tankFeed;
  if (f.pelletsLeft > 0)
    s.tank.food = clamp(s.tank.food + f.pelletsLeft * f.foodPerPellet, 0, 100);
  f.until = 0; f.pelletsLeft = 0; f.foodPerPellet = 0;
  return { ok: true, food: s.tank.food, pelletsLeft: 0 };
}
function startTankFeeding(s, now) {
  now = now === undefined ? s.lastTick : now;
  var f = v13of(s).tankFeed;
  if (f.pelletsLeft > 0 && now < f.until)
    return { ok: false, why: 'Đang cho ăn dở, thả nốt mấy viên đã',
      pelletsLeft: f.pelletsLeft, until: f.until };
  if (f.pelletsLeft > 0) finishTankFeeding(s);
  if (s.coins < TANK_FEED.coins) return { ok: false, why: 'Chưa đủ xu mua thức ăn' };
  if (s.tank.food > 92) return { ok: false, why: 'Bể đang no rồi' };
  s.coins -= TANK_FEED.coins;
  f.until = now + TANK_FEED.sessionMs;
  f.pelletsLeft = TANK_FEED.pellets;
  f.foodPerPellet = TANK_FEED.food / TANK_FEED.pellets;
  bump(s, 'feed');
  return { ok: true, pelletsLeft: f.pelletsLeft, until: f.until, food: s.tank.food };
}
function dropTankFood(s, now, x) {
  now = now === undefined ? s.lastTick : now;
  var f = v13of(s).tankFeed;
  if (!f.pelletsLeft) return { ok: false, why: 'Chưa bắt đầu cho ăn' };
  if (now >= f.until) {
    finishTankFeeding(s);
    return { ok: false, expired: true, why: 'Hết giờ, thức ăn còn lại tự vào bể rồi',
      food: s.tank.food, pelletsLeft: 0 };
  }
  f.pelletsLeft--;
  s.tank.food = clamp(s.tank.food + f.foodPerPellet, 0, 100);
  var done = f.pelletsLeft === 0;
  if (done) { f.until = 0; f.foodPerPellet = 0; }
  return { ok: true, x: x === undefined ? 0.5 : clamp(+x, 0, 1),
    pelletsLeft: f.pelletsLeft, food: s.tank.food, done: done };
}

/* ---------- Badge v13 truy đúng chỗ ----------
   Chỉ đếm việc bấm được ngay: quà NPC chưa nhận / đơn NPC đã đủ cá, và
   thủy quái con đang chờ nhận vào bể. Đơn chưa đủ cá không lên badge
   (không số mồ côi). items nói rõ app phải mở đâu. */
function v13Badges(s, now) {
  var v = v13of(s), items = [];
  var vis = dailyVisitorInfo(s, now);
  if (vis.actionable) items.push({ kind: 'visitor', count: 1, action: 'visitor',
    loc: vis.loc, text: vis.kind === 'gift'
      ? vis.name + ' ghé cầu có quà cho cần thủ'
      : 'Đủ cá giao cho ' + vis.name + ' rồi' });
  if (v.pendingBabies.length) items.push({ kind: 'pendingBaby',
    count: v.pendingBabies.length, action: 'tank',
    text: 'Thủy quái con đang chờ một chỗ trong bể' });
  return { total: items.reduce(function (a, x) { return a + x.count; }, 0),
    visitor: vis.actionable ? 1 : 0, pendingBabies: v.pendingBabies.length,
    items: items };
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
  /* v16: cấp hỏng về miền thật trước mọi xét mở nơi; save hợp lệ giữ
     nguyên cấp (cấp cao tự mở hang, 27 chưa, 28 mở). Nơi không có thật
     hoặc chưa mở (save sửa tay đứng trong hang ở cấp thấp) về nơi cao
     nhất đã mở thay vì câu ở nơi bị khóa. */
  base.level = isFinite(+base.level) ? clamp(Math.floor(+base.level), 1, 999) : 1;
  if (!LOCATIONS[base.loc] || !locUnlocked(base, base.loc)) {
    var openNow = unlockedLocs(base);
    base.loc = openNow[openNow.length - 1];
  }
  Object.keys(UPGRADES).forEach(function (k) {
    base.upgrades[k] = isFinite(+base.upgrades[k])
      ? clamp(Math.floor(+base.upgrades[k]), 0, UPGRADES[k].max) : 0;
  });
  /* Đợt 17 QA: save hỏng SAI KIỂU (giỏ là object, rods null, cá bể là
     chuỗi…) từng làm sập ngay lúc tải, trước cả sanitize của app.
     Ép mọi danh sách/bảng về đúng kiểu rỗng ở đây; save hợp lệ đi qua
     nguyên vẹn, không đổi khóa hay version. */
  ['basket', 'rods', 'corner', 'claimedAch'].forEach(function (k) {
    if (!Array.isArray(base[k])) base[k] = k === 'rods' ? ['tre'] : [];
  });
  ['fish', 'decor', 'decorOff', 'bgs'].forEach(function (k) {
    if (!Array.isArray(base.tank[k])) base.tank[k] = k === 'bgs' ? ['xanh'] : [];
  });
  ['baits', 'collection', 'nets', 'daily', 'cat', 'quests'].forEach(function (k) {
    if (!base[k] || typeof base[k] !== 'object' || Array.isArray(base[k]))
      base[k] = newState(now)[k];
  });
  if (!Array.isArray(base.quests.ids)) base.quests.ids = [];
  if (!Array.isArray(base.quests.claimed)) base.quests.claimed = [];
  Object.keys(base.nets).forEach(function (k) {
    /* v16: lưới ở nơi không có thật/chưa mở bị bỏ (trước đây tick một
       khóa lạ là rollSpecies bể rỗng); lưới hang của save đủ cấp giữ
       nguyên cá, giờ và chế độ. */
    if (!LOCATIONS[+k] || String(+k) !== String(k) || !locUnlocked(base, +k) ||
        !base.nets[k] || typeof base.nets[k] !== 'object') {
      delete base.nets[k]; return;
    }
    if (!Array.isArray(base.nets[k].fish)) base.nets[k].fish = [];
    if (!isFinite(+base.nets[k].since)) base.nets[k].since = now;
    if (!NET_MODES[base.nets[k].mode]) base.nets[k].mode = 'thuong';
  });
  /* Đợt 18 QA: phần tử hỏng BÊN TRONG danh sách đúng kiểu vẫn sập được
     (cá bể null, sổ loài null, id nhiệm vụ lạ, cá thiếu giá ra NaN).
     Chỉ bỏ đúng phần tử không dùng được; cá thiếu giá giữ lại với giá 0
     thay vì làm xu thành NaN. Save hợp lệ không đổi một trường nào. */
  function cleanFish(list) {
    return list.filter(function (f) {
      if (!f || typeof f !== 'object' || Array.isArray(f)) return false;
      if (!isFinite(+f.price)) f.price = 0;
      return true;
    });
  }
  base.basket = cleanFish(base.basket);
  base.tank.fish = cleanFish(base.tank.fish);
  Object.keys(base.nets).forEach(function (k) {
    base.nets[k].fish = cleanFish(base.nets[k].fish);
  });
  Object.keys(base.collection).forEach(function (k) {
    if (!base.collection[k] || typeof base.collection[k] !== 'object' ||
        Array.isArray(base.collection[k])) delete base.collection[k];
  });
  base.quests.ids = base.quests.ids.filter(function (id) {
    return QUEST_POOL.some(function (q) { return q.id === id; });
  });
  /* Chuyển save v7 -> v8: không đụng xu/cá/sổ/đồ cũ, chỉ bù khối v8 rỗng
     và ghi biến thể theo loài cho những con cá Vàng/Cầu Vồng người chơi
     đang thật sự giữ (giỏ/bể/lưới). Con đã bán trước v8 thì sổ cũ không
     có loài của nó nên không bịa ra. */
  v8of(base);
  v13of(base);   /* v13: save cũ bù khối rỗng, khối hỏng dọn từng phần */
  /* v16: nội dung đã sinh trong save không được chỉ vào nơi chưa mở.
     Save thật không bao giờ có các trường này (mọi hàm sinh đều lấy
     unlockedLocs, NPC còn bỏ hang); chỉ save sửa tay/hỏng mới bị dọn,
     và dọn là sinh lại hợp lệ ở lần ensure kế chứ không kẹt mục tiêu.
     Tiến độ cá/xu/sổ không đụng tới. */
  (function () {
    var v = base.v8;
    v.orders = v.orders.filter(function (o) {
      return o && LOCATIONS[o.loc] && locUnlocked(base, o.loc) &&
        (o.kind !== 'species' || (SPECIES_BY_ID[o.sp] &&
          SPECIES_BY_ID[o.sp].loc === o.loc)) &&
        (o.kind !== 'night' || SPECIES.some(function (sp) {
          return sp.loc === o.loc && sp.night;
        }));
    });
    if (v.clue && (!LOCATIONS[v.clue.loc] || !locUnlocked(base, v.clue.loc) ||
        SPECIES_BY_ID[v.clue.sp].loc !== v.clue.loc)) v.clue = null;
    if ((v.weekly.featured >= 0 && (!LOCATIONS[v.weekly.featured] ||
          !locUnlocked(base, v.weekly.featured))) ||
        (v.weekly.species && (!SPECIES_BY_ID[v.weekly.species] ||
          !locUnlocked(base, SPECIES_BY_ID[v.weekly.species].loc))))
      v.weekly = newV8().weekly;
    if (v.guests.repeat && v.guests.repeat.slots.some(function (x) {
          return (x.loc !== undefined && !locUnlocked(base, x.loc)) ||
            (x.sp && !locUnlocked(base, SPECIES_BY_ID[x.sp].loc));
        })) v.guests.repeat = null;
    var w = base.v13;
    Object.keys(w.hotspots).forEach(function (k) {
      if (!locUnlocked(base, +k)) delete w.hotspots[k];
    });
    if (w.visitor && (!locUnlocked(base, w.visitor.loc) ||
        LOCATIONS[w.visitor.loc].kind === 'cave')) w.visitor = null;
  })();
  var held = (base.basket || []).concat(base.tank.fish || []);
  Object.keys(base.nets || {}).forEach(function (k) {
    held = held.concat((base.nets[k] && base.nets[k].fish) || []);
  });
  held.forEach(function (f) {
    var c = f && base.collection[f.sp];
    if (!c) return;
    if (f.variant === 'vang') c.vang = Math.max(1, c.vang || 0);
    if (f.variant === 'cauvong') c.cauvong = Math.max(1, c.cauvong || 0);
  });
  base.version = 2;
  return base;
}

return {
  RARITIES:RARITIES, LOCATIONS:LOCATIONS, SPECIES:SPECIES, SPECIES_BY_ID:SPECIES_BY_ID,
  RODS:RODS, BAITS:BAITS, UPGRADES:UPGRADES, TANK_DECOR:TANK_DECOR, TANK_BGS:TANK_BGS,
  TANK_PRICES:TANK_PRICES, CORNER:CORNER, DECOR_LARGE_MAX:DECOR_LARGE_MAX,
  DECOR_THEMES:DECOR_THEMES, QUEST_POOL:QUEST_POOL, ACHIEVEMENTS:ACHIEVEMENTS,
  TITLES:TITLES, WEATHER_NAME:WEATHER_NAME, EVENT_INFO:EVENT_INFO, NET_CAP:NET_CAP, NET_MS:NET_MS,
  clamp:clamp, hash:hash, expNeed:expNeed, newState:newState, envAt:envAt, envRareBonus:envRareBonus,
  rodOf:rodOf, baitOf:baitOf, gear:gear, biteDelay:biteDelay, makeFish:makeFish,
  rollSpecies:rollSpecies, rollCatch:rollCatch, createFight:createFight, stepFight:stepFight,
  addExp:addExp, addCoins:addCoins, bump:bump, locUnlocked:locUnlocked, titleOf:titleOf,
  recordCatch:recordCatch, fishValue:fishValue, sellPrice:sellPrice,
  MARKET:MARKET, baseSellPrice:baseSellPrice, marketBoard:marketBoard,
  marketPriceInfo:marketPriceInfo, marketMul:marketMul,
  marketSummary:marketSummary, marketBasketSummary:marketBasketSummary,
  basketCap:basketCap, tankCap:tankCap, basketFull:basketFull, addToBasket:addToBasket,
  sellBasketAt:sellBasketAt, sellAll:sellAll, releaseAt:releaseAt, toTank:toTank,
  buyRod:buyRod, buyBait:buyBait, useBait:useBait, buyUpgrade:buyUpgrade, buyCorner:buyCorner,
  tankHappy:tankHappy, feedTank:feedTank, cleanTank:cleanTank, tankIncomePerHour:tankIncomePerHour,
  collectTank:collectTank, upgradeTank:upgradeTank, buyDecor:buyDecor, buyOrSetBg:buyOrSetBg,
  decorOf:decorOf, cornerOf:cornerOf, displayedDecor:displayedDecor, decorInfo:decorInfo,
  tankDecorList:tankDecorList, tankDecorPage:tankDecorPage, purchaseDecor:purchaseDecor,
  toggleDecor:toggleDecor, cornerList:cornerList, cornerPage:cornerPage,
  cornerEffects:cornerEffects, purchaseCorner:purchaseCorner,
  renameFish:renameFish, breedPair:breedPair, breed:breed, sellTankAt:sellTankAt,
  netsOwned:netsOwned, netsPlaced:netsPlaced, placeNet:placeNet, removeNet:removeNet,
  tick:tick, collectNet:collectNet, petCat:petCat, ensureQuests:ensureQuests,
  questList:questList, claimQuest:claimQuest, achValue:achValue, claimAch:claimAch,
  REPUTATION:REPUTATION, ORDER_CLIENTS:ORDER_CLIENTS, COLLECTION_SETS:COLLECTION_SETS,
  CRAFTS:CRAFTS, FISH_TRAITS:FISH_TRAITS,
  v8of:v8of, unlockedLocs:unlockedLocs, addShells:addShells,
  expectedFishPrice:expectedFishPrice, reputationInfo:reputationInfo,
  makeOrder:makeOrder, ensureOrders:ensureOrders, matchesOrder:matchesOrder,
  orderCandidates:orderCandidates, orderProgress:orderProgress, orderText:orderText,
  deliverOrder:deliverOrder, rerollOrder:rerollOrder,
  setProgress:setProgress, collectionSets:collectionSets, claimSet:claimSet,
  craftOf:craftOf, craftItem:craftItem, useItem:useItem, activeBuffs:activeBuffs,
  weekKey:weekKey, ensureWeekly:ensureWeekly, weeklyList:weeklyList,
  claimWeekly:claimWeekly, ensureV8:ensureV8,
  traitOf:traitOf, breedParents:breedParents, babyVariantChances:babyVariantChances,
  breedPreview:breedPreview,
  reelPower:reelPower, questScale:questScale, progressScale:progressScale,
  TANK_INCOME_TIER:TANK_INCOME_TIER, TANK_INCOME_TIERS:TANK_INCOME_TIERS,
  NET_MODES:NET_MODES, netModeOf:netModeOf, setNetMode:setNetMode,
  CAT_GIFT_BOND:CAT_GIFT_BOND, catGiftTier:catGiftTier, catGiftInfo:catGiftInfo,
  claimCatGift:claimCatGift,
  CLUE_CONDITIONS:CLUE_CONDITIONS, clueConditionMet:clueConditionMet,
  makeClue:makeClue, ensureClue:ensureClue, clueText:clueText, clueInfo:clueInfo,
  rerollClue:rerollClue, claimClue:claimClue,
  EXHIBITION_TIERS:EXHIBITION_TIERS, tankScore:tankScore,
  exhibitionInfo:exhibitionInfo, claimExhibition:claimExhibition,
  kgOf:kgOf, recordBook:recordBook, noteMiss:noteMiss, maxGenOf:maxGenOf,
  SEASONS:SEASONS, seasonAt:seasonAt, seasonSpecies:seasonSpecies,
  ensureSeason:ensureSeason, seasonList:seasonList, claimSeason:claimSeason,
  seasonInfo:seasonInfo,
  TITLES_V8:TITLES_V8, levelTitle:levelTitle, titleList:titleList,
  selectedTitle:selectedTitle, selectTitle:selectTitle,
  ensureChallenge:ensureChallenge, challengeInfo:challengeInfo,
  claimChallenge:claimChallenge, challengeText:challengeText,
  GUEST_COMMISSIONS:GUEST_COMMISSIONS, GUEST_PREMIUM:GUEST_PREMIUM,
  GUEST_REPEAT_PREMIUM:GUEST_REPEAT_PREMIUM, guestFishMatches:guestFishMatches,
  guestList:guestList, guestInfo:guestInfo, guestBadge:guestBadge,
  guestKeepsakes:guestKeepsakes, guestsClaimedCount:guestsClaimedCount,
  submitGuestSlot:submitGuestSlot, claimGuest:claimGuest,
  ensureGuestRepeat:ensureGuestRepeat, makeGuestRepeat:makeGuestRepeat,
  rerollGuestRepeat:rerollGuestRepeat,
  VILLAGE_FOLK:VILLAGE_FOLK, VILLAGE_TOPICS:VILLAGE_TOPICS,
  VILLAGE_LETTERS:VILLAGE_LETTERS, CAT_GAME_TIERS:CAT_GAME_TIERS,
  villageDay:villageDay, catGameTier:catGameTier, catGameInfo:catGameInfo,
  guessCatGame:guessCatGame, ensureLetters:ensureLetters,
  letterList:letterList, readLetter:readLetter, unreadLetters:unreadLetters,
  TREASURE_MAP:TREASURE_MAP, MAP_KEEPSAKES:MAP_KEEPSAKES,
  TREASURE_HINTS:TREASURE_HINTS, treasureMapInfo:treasureMapInfo,
  treasureMapReward:treasureMapReward, noteTreasureMap:noteTreasureMap,
  speciesSeen:speciesSeen, collectionList:collectionList,
  speciesGuide:speciesGuide, pinnedSpeciesInfo:pinnedSpeciesInfo,
  pinSpecies:pinSpecies, unpinSpecies:unpinSpecies,
  BREED_NEED:BREED_NEED, breedPairs:breedPairs,
  chooseBreedSpecies:chooseBreedSpecies, clearBreedChoice:clearBreedChoice,
  tankPlan:tankPlan,
  WATER_ZONES:WATER_ZONES, HOTSPOT:HOTSPOT, FIGHT_PATTERNS:FIGHT_PATTERNS,
  PERFECT_HOOK:PERFECT_HOOK, MONSTERS:MONSTERS, MONSTER_BY_ID:MONSTER_BY_ID,
  MONSTER_STAGES:MONSTER_STAGES, MONSTER_BONUS_CAP:MONSTER_BONUS_CAP,
  COSMETICS:COSMETICS, COSMETIC_SLOTS:COSMETIC_SLOTS, TANK_FEED:TANK_FEED,
  v13of:v13of, zoneOf:zoneOf, zoneForX:zoneForX, zoneForPower:zoneForPower,
  fightPatternOf:fightPatternOf, hookQuality:hookQuality, isDaytime:isDaytime,
  monsterChance:monsterChance, monsterConditionParts:monsterConditionParts,
  monsterPresent:monsterPresent,
  peekHotspot:peekHotspot, ensureHotspot:ensureHotspot,
  isHotspotHit:isHotspotHit, hotspotInfo:hotspotInfo,
  shadowOf:shadowOf, prepareCast:prepareCast, commitCastBite:commitCastBite,
  rollbackCast:rollbackCast, noteHook:noteHook, streakInfo:streakInfo,
  resolveCastOutcome:resolveCastOutcome,
  claimPendingMonsterBaby:claimPendingMonsterBaby, monsterBook:monsterBook,
  tankFishInfo:tankFishInfo, hasMonsterBaby:hasMonsterBaby,
  ensureDailyVisitor:ensureDailyVisitor, dailyVisitorInfo:dailyVisitorInfo,
  claimVisitorGift:claimVisitorGift, deliverVisitorOrder:deliverVisitorOrder,
  cosmeticOf:cosmeticOf, cosmeticsList:cosmeticsList,
  equippedCosmetics:equippedCosmetics, buyCosmetic:buyCosmetic,
  equipCosmetic:equipCosmetic,
  setDecorPosition:setDecorPosition, decorPosition:decorPosition,
  decorPositions:decorPositions, resetDecorPositions:resetDecorPositions,
  cleanFishName:cleanFishName, setFishName:setFishName,
  startTankFeeding:startTankFeeding, dropTankFood:dropTankFood,
  finishTankFeeding:finishTankFeeding, v13Badges:v13Badges,
  serialize:serialize, deserialize:deserialize
};
});
