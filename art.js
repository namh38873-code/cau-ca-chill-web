'use strict';
/* Câu Cá Chill v8 — PIXEL 100% một lưới duy nhất (canvas 720x1280,
   1 pixel art = 2x2px logic). Mọi sprite (nền cover/crop, cá, nhân vật,
   mèo, icon, vật phẩm, cầu, decor) đi qua pipeline buffer native:
   vẽ nearest vào canvas ngoài màn hình đúng 1/2 cỡ đích (xoay khóa bậc
   1/64 vòng, lật, mờ bằng dither Bayer, bóng silhouette cứng đều làm
   ở native) rồi phóng x2 nearest — nên thu nhỏ không nguyên hay xoay
   cũng không bao giờ sinh pixel 1px/nhoè/méo lưới. Hiệu ứng code là ô
   chẵn trên lưới 2px, khung là pxFrame bậc thang tô đặc (không stroke),
   ánh sáng là dải phẳng + dither, chữ tên cá dùng CCPixelFont (chưa có
   font thì bỏ chữ). Nhân vật/mèo giữ nguyên ít cử động v7.
   Helper dùng lại cho tính năng mới: xem CCArt ở cuối file
   (pxFrame/dither/bands/sparkle/drawSceneThumb/icon 'v8/...'). */
(function () {
var ACTORS = {"char":{"idle":{"fps":1.48,"loop":true,"frames":[{"file":"char-sit-breathe-1.png","src":"assets-v11/actors/char-sit-breathe-1.png","anchor":[0.4773,0.974],"grip":[0.6065,0.6195],"reel":[0.5776,0.692],"rod_dir":[0.85,-0.527],"rod_behind":false,"duration_s":1.26},{"file":"char-sit-breathe-2.png","src":"assets-v11/actors/char-sit-breathe-2.png","anchor":[0.4773,0.974],"grip":[0.6065,0.6162],"reel":[0.5776,0.6887],"rod_dir":[0.85,-0.527],"rod_behind":false,"duration_s":0.63},{"file":"char-sit-breathe-3.png","src":"assets-v11/actors/char-sit-breathe-3.png","anchor":[0.4773,0.974],"grip":[0.6065,0.613],"reel":[0.5776,0.6855],"rod_dir":[0.85,-0.527],"rod_behind":false,"duration_s":1.26},{"file":"char-sit-breathe-2.png","src":"assets-v11/actors/char-sit-breathe-2.png","anchor":[0.4773,0.974],"grip":[0.6065,0.6162],"reel":[0.5776,0.6887],"rod_dir":[0.85,-0.527],"rod_behind":false,"duration_s":0.63}]},"wait":{"fps":1.48,"loop":true,"frames":[{"file":"char-sit-breathe-1.png","src":"assets-v11/actors/char-sit-breathe-1.png","anchor":[0.4773,0.974],"grip":[0.6065,0.6195],"reel":[0.5776,0.692],"rod_dir":[0.85,-0.527],"rod_behind":false,"duration_s":1.26},{"file":"char-sit-breathe-2.png","src":"assets-v11/actors/char-sit-breathe-2.png","anchor":[0.4773,0.974],"grip":[0.6065,0.6162],"reel":[0.5776,0.6887],"rod_dir":[0.85,-0.527],"rod_behind":false,"duration_s":0.63},{"file":"char-sit-breathe-3.png","src":"assets-v11/actors/char-sit-breathe-3.png","anchor":[0.4773,0.974],"grip":[0.6065,0.613],"reel":[0.5776,0.6855],"rod_dir":[0.85,-0.527],"rod_behind":false,"duration_s":1.26},{"file":"char-sit-breathe-2.png","src":"assets-v11/actors/char-sit-breathe-2.png","anchor":[0.4773,0.974],"grip":[0.6065,0.6162],"reel":[0.5776,0.6887],"rod_dir":[0.85,-0.527],"rod_behind":false,"duration_s":0.63}]},"standUp":{"fps":5.56,"loop":false,"frames":[{"file":"char-rise.png","src":"assets-v11/actors/char-rise.png","anchor":[0.4773,0.974],"grip":[0.6173,0.5942],"reel":[0.5893,0.6684],"rod_dir":[0.819,-0.573],"rod_behind":false,"duration_s":0.16},{"file":"char-ready.png","src":"assets-v11/actors/char-ready.png","anchor":[0.4773,0.974],"grip":[0.7194,0.4526],"reel":[0.6928,0.5289],"rod_dir":[0.781,-0.625],"rod_behind":false,"duration_s":0.2}]},"sitDown":{"fps":4.84,"loop":false,"frames":[{"file":"char-ready.png","src":"assets-v11/actors/char-ready.png","anchor":[0.4773,0.974],"grip":[0.7194,0.4526],"reel":[0.6928,0.5289],"rod_dir":[0.781,-0.625],"rod_behind":false,"duration_s":0.14},{"file":"char-rise.png","src":"assets-v11/actors/char-rise.png","anchor":[0.4773,0.974],"grip":[0.6173,0.5942],"reel":[0.5893,0.6684],"rod_dir":[0.819,-0.573],"rod_behind":false,"duration_s":0.18},{"file":"char-sit-breathe-1.png","src":"assets-v11/actors/char-sit-breathe-1.png","anchor":[0.4773,0.974],"grip":[0.6065,0.6195],"reel":[0.5776,0.692],"rod_dir":[0.85,-0.527],"rod_behind":false,"duration_s":0.3}]},"cast":{"fps":5.0,"loop":false,"frames":[{"file":"char-ready.png","src":"assets-v11/actors/char-ready.png","anchor":[0.4773,0.974],"grip":[0.7194,0.4526],"reel":[0.6928,0.5289],"rod_dir":[0.781,-0.625],"rod_behind":false,"duration_s":0.12},{"file":"char-cast-back.png","src":"assets-v11/actors/char-cast-back.png","anchor":[0.4773,0.974],"grip":[0.7518,0.3756],"reel":[0.7704,0.4602],"rod_dir":[-0.545,-0.838],"rod_behind":true,"duration_s":0.3},{"file":"char-cast-swing.png","src":"assets-v11/actors/char-cast-swing.png","anchor":[0.4773,0.974],"grip":[0.7443,0.4442],"reel":[0.7345,0.5334],"rod_dir":[0.287,-0.958],"rod_behind":false,"duration_s":0.1},{"file":"char-cast-release.png","src":"assets-v11/actors/char-cast-release.png","anchor":[0.4773,0.974],"grip":[0.7423,0.6208],"reel":[0.7104,0.6866],"rod_dir":[0.935,-0.355],"rod_behind":false,"duration_s":0.28}]},"hook":{"fps":5.45,"loop":false,"frames":[{"file":"char-rise.png","src":"assets-v11/actors/char-rise.png","anchor":[0.4773,0.974],"grip":[0.6173,0.5942],"reel":[0.5893,0.6684],"rod_dir":[0.819,-0.573],"rod_behind":false,"duration_s":0.1},{"file":"char-hook.png","src":"assets-v11/actors/char-hook.png","anchor":[0.4773,0.974],"grip":[0.7393,0.481],"reel":[0.7207,0.5657],"rod_dir":[0.545,-0.838],"rod_behind":false,"duration_s":0.25},{"file":"char-pull-light-1.png","src":"assets-v11/actors/char-pull-light-1.png","anchor":[0.4773,0.974],"grip":[0.7532,0.4784],"reel":[0.7311,0.5601],"rod_dir":[0.648,-0.762],"rod_behind":false,"duration_s":0.2}]},"pullLight":{"fps":2.22,"loop":true,"frames":[{"file":"char-pull-light-1.png","src":"assets-v11/actors/char-pull-light-1.png","anchor":[0.4773,0.974],"grip":[0.7532,0.4784],"reel":[0.7311,0.5601],"rod_dir":[0.648,-0.762],"rod_behind":false,"duration_s":0.45},{"file":"char-pull-light-2.png","src":"assets-v11/actors/char-pull-light-2.png","anchor":[0.4773,0.974],"grip":[0.7498,0.4784],"reel":[0.7277,0.5601],"rod_dir":[0.648,-0.762],"rod_behind":false,"duration_s":0.45}]},"pullHard":{"fps":3.33,"loop":true,"frames":[{"file":"char-pull-hard-1.png","src":"assets-v11/actors/char-pull-hard-1.png","anchor":[0.4773,0.974],"grip":[0.7423,0.6027],"reel":[0.7219,0.6858],"rod_dir":[0.6,-0.8],"rod_behind":false,"duration_s":0.3},{"file":"char-pull-hard-2.png","src":"assets-v11/actors/char-pull-hard-2.png","anchor":[0.4773,0.974],"grip":[0.7355,0.6066],"reel":[0.7151,0.6897],"rod_dir":[0.6,-0.8],"rod_behind":false,"duration_s":0.3}]},"balance":{"fps":2.5,"loop":true,"frames":[{"file":"char-balance-1.png","src":"assets-v11/actors/char-balance-1.png","anchor":[0.4773,0.974],"grip":[0.7227,0.6584],"reel":[0.6948,0.7327],"rod_dir":[0.819,-0.573],"rod_behind":false,"duration_s":0.4},{"file":"char-balance-2.png","src":"assets-v11/actors/char-balance-2.png","anchor":[0.4773,0.974],"grip":[0.7193,0.6545],"reel":[0.6914,0.7288],"rod_dir":[0.819,-0.573],"rod_behind":false,"duration_s":0.4}]},"yanked":{"fps":4.0,"loop":true,"frames":[{"file":"char-yanked-1.png","src":"assets-v11/actors/char-yanked-1.png","anchor":[0.4773,0.974],"grip":[0.8261,0.6364],"reel":[0.7935,0.6995],"rod_dir":[0.958,-0.287],"rod_behind":false,"duration_s":0.25},{"file":"char-yanked-2.png","src":"assets-v11/actors/char-yanked-2.png","anchor":[0.4773,0.974],"grip":[0.833,0.6403],"reel":[0.8003,0.7034],"rod_dir":[0.958,-0.287],"rod_behind":false,"duration_s":0.25}]},"danger":{"fps":5.56,"loop":true,"frames":[{"file":"char-danger-1.png","src":"assets-v11/actors/char-danger-1.png","anchor":[0.4773,0.974],"grip":[0.6286,0.706],"reel":[0.6058,0.7869],"rod_dir":[0.669,-0.743],"rod_behind":false,"duration_s":0.18},{"file":"char-danger-2.png","src":"assets-v11/actors/char-danger-2.png","anchor":[0.4773,0.974],"grip":[0.632,0.706],"reel":[0.6092,0.7869],"rod_dir":[0.669,-0.743],"rod_behind":false,"duration_s":0.18}]},"win":{"fps":2.5,"loop":false,"frames":[{"file":"char-win-1.png","src":"assets-v11/actors/char-win-1.png","anchor":[0.4773,0.974],"grip":[0.7714,0.2468],"reel":[0.7538,0.3321],"rod_dir":[0.514,-0.857],"rod_behind":false,"duration_s":0.35},{"file":"char-win-2.png","src":"assets-v11/actors/char-win-2.png","anchor":[0.4773,0.974],"grip":[0.7714,0.239],"reel":[0.7538,0.3243],"rod_dir":[0.514,-0.857],"rod_behind":false,"duration_s":0.35},{"file":"char-win-1.png","src":"assets-v11/actors/char-win-1.png","anchor":[0.4773,0.974],"grip":[0.7714,0.2468],"reel":[0.7538,0.3321],"rod_dir":[0.514,-0.857],"rod_behind":false,"duration_s":0.5}]},"happy":{"fps":1.67,"loop":false,"frames":[{"file":"char-win-1.png","src":"assets-v11/actors/char-win-1.png","anchor":[0.4773,0.974],"grip":[0.7714,0.2468],"reel":[0.7538,0.3321],"rod_dir":[0.514,-0.857],"rod_behind":false,"duration_s":0.6}]},"snapped":{"fps":2.0,"loop":false,"frames":[{"file":"char-snapped.png","src":"assets-v11/actors/char-snapped.png","anchor":[0.4773,0.974],"grip":[0.7427,0.4242],"reel":[0.7301,0.5123],"rod_dir":[0.371,-0.928],"rod_behind":false,"duration_s":0.3},{"file":"char-sad.png","src":"assets-v11/actors/char-sad.png","anchor":[0.4773,0.974],"grip":[0.5837,0.7377],"reel":[0.551,0.8008],"rod_dir":[0.958,-0.287],"rod_behind":false,"duration_s":0.7}]},"escaped":{"fps":1.25,"loop":false,"frames":[{"file":"char-sad.png","src":"assets-v11/actors/char-sad.png","anchor":[0.4773,0.974],"grip":[0.5837,0.7377],"reel":[0.551,0.8008],"rod_dir":[0.958,-0.287],"rod_behind":false,"duration_s":0.8}]}},"cat":{"idle":{"fps":5,"loop":true,"frames":[{"file":"cat-idle-1.png","anchor":[0.5,0.9474]},{"file":"cat-idle-2.png","anchor":[0.5,0.9474]},{"file":"cat-idle-3.png","anchor":[0.5,0.9474]},{"file":"cat-idle-4.png","anchor":[0.5,0.9474]}]},"watch":{"fps":8,"loop":true,"frames":[{"file":"cat-watch-1.png","anchor":[0.6042,0.9474]},{"file":"cat-watch-2.png","anchor":[0.5,0.9474]},{"file":"cat-watch-3.png","anchor":[0.5,0.9474]},{"file":"cat-watch-4.png","anchor":[0.5208,0.9474]}]},"startled":{"fps":8,"loop":false,"frames":[{"file":"cat-startled-1.png","anchor":[0.5,0.9474]},{"file":"cat-startled-2.png","anchor":[0.5,0.9474]},{"file":"cat-startled-3.png","anchor":[0.4792,0.9474]}]},"happy":{"fps":8,"loop":true,"frames":[{"file":"cat-happy-1.png","anchor":[0.5,0.9474]},{"file":"cat-happy-2.png","anchor":[0.5,0.9474]},{"file":"cat-happy-3.png","anchor":[0.5,0.9474]},{"file":"cat-happy-4.png","anchor":[0.5,0.9474]}]}}};
var FISH_META = {"ao0":[153,112,[[0.0327,0.5303],[0.0327,0.5079],[0.0327,0.4856]]],"ao1":[152,128,[[0.0329,0.5357],[0.0329,0.5162],[0.0329,0.4966]]],"ao2":[164,112,[[0.0732,0.536],[0.0732,0.5137],[0.0732,0.4914]]],"ao3":[158,112,[[0.0316,0.5361],[0.0316,0.5138],[0.0316,0.4915]]],"ao4":[160,102,[[0.0312,0.5365],[0.0312,0.512],[0.0312,0.4874]]],"ao5":[177,89,[[0.0282,0.5442],[0.0282,0.5161],[0.0282,0.488]]],"ao6":[185,84,[[0.1622,0.5435],[0.1622,0.5137],[0.1622,0.484]]],"ao7":[152,86,[[0.0329,0.543],[0.0329,0.5139],[0.0329,0.4849]]],"ao8":[165,112,[[0.0727,0.5361],[0.0727,0.5138],[0.0727,0.4915]]],"ao9":[180,89,[[0.0278,0.5444],[0.0278,0.5163],[0.0278,0.4882]]],"ao10":[170,114,[[0.0765,0.5358],[0.0765,0.5139],[0.0765,0.492]]],"ao11":[212,128,[[0.1604,0.5401],[0.1604,0.5205],[0.1604,0.501]]],"suoi0":[152,96,[[0.0329,0.5368],[0.0329,0.5108],[0.0329,0.4847]]],"suoi1":[152,86,[[0.0329,0.543],[0.0329,0.5139],[0.0329,0.4849]]],"suoi2":[152,90,[[0.0329,0.5377],[0.0329,0.51],[0.0329,0.4822]]],"suoi3":[155,100,[[0.0323,0.5366],[0.0323,0.5116],[0.0323,0.4866]]],"suoi4":[153,108,[[0.0327,0.536],[0.0327,0.5129],[0.0327,0.4897]]],"suoi5":[156,96,[[0.0321,0.5393],[0.0321,0.5133],[0.0321,0.4872]]],"suoi6":[190,74,[[0.0579,0.5801],[0.0579,0.5262],[0.0579,0.4723]]],"suoi7":[153,110,[[0.0327,0.5348],[0.0327,0.5121],[0.0327,0.4894]]],"suoi8":[158,98,[[0.0316,0.5389],[0.0316,0.5134],[0.0316,0.4879]]],"suoi9":[154,108,[[0.0325,0.5361],[0.0325,0.513],[0.0325,0.4899]]],"suoi10":[162,109,[[0.0309,0.5384],[0.0309,0.5155],[0.0309,0.4925]]],"suoi11":[186,108,[[0.0484,0.543],[0.0484,0.5199],[0.0484,0.4967]]],"hosen0":[146,142,[[0.0342,0.477],[0.0342,0.4593],[0.0342,0.4417]]],"hosen1":[154,104,[[0.0325,0.535],[0.0325,0.511],[0.0325,0.4869]]],"hosen2":[155,126,[[0.0323,0.5287],[0.0323,0.5089],[0.0323,0.4891]]],"hosen3":[171,91,[[0.0292,0.3753],[0.0292,0.3478],[0.0292,0.3204]]],"hosen4":[156,128,[[0.0321,0.5355],[0.0321,0.5159],[0.0321,0.4964]]],"hosen5":[156,103,[[0.0321,0.536],[0.0321,0.5118],[0.0321,0.4875]]],"hosen6":[171,116,[[0.0702,0.5418],[0.0702,0.5203],[0.0702,0.4987]]],"hosen7":[154,105,[[0.0325,0.5271],[0.0325,0.5033],[0.0325,0.4795]]],"hosen8":[160,105,[[0.0312,0.5388],[0.0312,0.515],[0.0312,0.4912]]],"hosen9":[171,109,[[0.0292,0.5384],[0.0292,0.5155],[0.0292,0.4925]]],"hosen10":[179,118,[[0.0782,0.5416],[0.0782,0.5204],[0.0782,0.4992]]],"hosen11":[185,114,[[0.027,0.5338],[0.027,0.5119],[0.027,0.49]]],"song0":[173,100,[[0.0867,0.5364],[0.0867,0.5114],[0.0867,0.4864]]],"song1":[175,102,[[0.1086,0.5363],[0.1086,0.5118],[0.1086,0.4873]]],"song2":[175,100,[[0.0857,0.5366],[0.0857,0.5116],[0.0857,0.4866]]],"song3":[175,96,[[0.1486,0.537],[0.1486,0.511],[0.1486,0.4849]]],"song4":[187,98,[[0.1604,0.5368],[0.1604,0.5113],[0.1604,0.4858]]],"song5":[184,72,[[0.0272,0.5507],[0.0272,0.5159],[0.0272,0.4812]]],"song6":[160,118,[[0.0312,0.5353],[0.0312,0.5142],[0.0312,0.493]]],"song7":[225,75,[[0.16,0.5755],[0.16,0.5223],[0.16,0.4691]]],"song8":[169,124,[[0.0296,0.5351],[0.0296,0.515],[0.0296,0.4948]]],"song9":[201,63,[[0.0249,0.5858],[0.0249,0.5225],[0.0249,0.4592]]],"song10":[198,112,[[0.0859,0.5361],[0.0859,0.5138],[0.0859,0.4915]]],"song11":[234,123,[[0.1453,0.5455],[0.1453,0.5252],[0.1453,0.5048]]],"bien0":[155,98,[[0.0323,0.5368],[0.0323,0.5113],[0.0323,0.4858]]],"bien1":[152,90,[[0.0329,0.5377],[0.0329,0.51],[0.0329,0.4822]]],"bien2":[174,118,[[0.0287,0.532],[0.0287,0.5108],[0.0287,0.4896]]],"bien3":[159,108,[[0.0314,0.539],[0.0314,0.5158],[0.0314,0.4927]]],"bien4":[160,101,[[0.0312,0.5362],[0.0312,0.5114],[0.0312,0.4866]]],"bien5":[153,129,[[0.0327,0.5298],[0.0327,0.5104],[0.0327,0.491]]],"bien6":[185,134,[[0.027,0.5308],[0.027,0.5121],[0.027,0.4934]]],"bien7":[152,101,[[0.0329,0.5362],[0.0329,0.5114],[0.0329,0.4867]]],"bien8":[147,132,[[0.034,0.5132],[0.034,0.4943],[0.034,0.4754]]],"bien9":[186,107,[[0.2043,0.5622],[0.2043,0.5388],[0.2043,0.5154]]],"bien10":[225,120,[[0.2444,0.532],[0.2444,0.5112],[0.2444,0.4903]]],"bien11":[216,148,[[0.0231,0.5299],[0.0231,0.513],[0.0231,0.4962]]],"trang0":[153,108,[[0.0327,0.536],[0.0327,0.5129],[0.0327,0.4897]]],"trang1":[153,108,[[0.0327,0.535],[0.0327,0.5118],[0.0327,0.4887]]],"trang2":[152,104,[[0.0329,0.5354],[0.0329,0.5113],[0.0329,0.4873]]],"trang3":[169,111,[[0.0296,0.5382],[0.0296,0.5156],[0.0296,0.4931]]],"trang4":[155,100,[[0.0323,0.5368],[0.0323,0.5118],[0.0323,0.4868]]],"trang5":[162,112,[[0.0309,0.5424],[0.0309,0.5201],[0.0309,0.4978]]],"trang6":[162,132,[[0.0309,0.5398],[0.0309,0.5209],[0.0309,0.502]]],"trang7":[152,94,[[0.0329,0.542],[0.0329,0.5154],[0.0329,0.4888]]],"trang8":[158,110,[[0.0316,0.5358],[0.0316,0.5131],[0.0316,0.4904]]],"trang9":[174,110,[[0.0287,0.5428],[0.0287,0.5201],[0.0287,0.4973]]],"trang10":[173,109,[[0.0289,0.5383],[0.0289,0.5154],[0.0289,0.4925]]],"trang11":[202,116,[[0.0594,0.5419],[0.0594,0.5203],[0.0594,0.4988]]],"hang0":[152,80,[[0.0329,0.5436],[0.0329,0.5124],[0.0329,0.4811]]],"hang1":[153,104,[[0.0327,0.5349],[0.0327,0.5108],[0.0327,0.4868]]],"hang2":[193,75,[[0.0674,0.5729],[0.0674,0.5197],[0.0674,0.4666]]],"hang3":[159,128,[[0.0314,0.5405],[0.0314,0.521],[0.0314,0.5015]]],"hang4":[156,102,[[0.0321,0.5364],[0.0321,0.5119],[0.0321,0.4874]]],"hang5":[186,102,[[0.2043,0.5595],[0.2043,0.535],[0.2043,0.5105]]],"hang6":[190,84,[[0.1947,0.5433],[0.1947,0.5135],[0.1947,0.4837]]],"hang7":[148,138,[[0.0338,0.5625],[0.0338,0.5444],[0.0338,0.5263]]],"hang8":[157,116,[[0.0318,0.5343],[0.0318,0.5127],[0.0318,0.4912]]],"hang9":[179,71,[[0.0279,0.5567],[0.0279,0.5215],[0.0279,0.4862]]],"hang10":[166,124,[[0.0301,0.535],[0.0301,0.5149],[0.0301,0.4947]]],"hang11":[194,116,[[0.0258,0.5418],[0.0258,0.5202],[0.0258,0.4987]]]};   /* id: [cellW, cellH, mouthFrames[3][x,y]] — đầu sang trái */
/* v28 FULL PIXEL ALL dễ nhận diện: 1 pixel art = 3x3px logic.
   Lưới 6px của v27 làm icon/nhân vật/nền nát trên máy thật; 3px vẫn
   nearest + alpha cứng, không gradient/blur/mịn, nhưng đủ chi tiết. */
var PX = 3;
function snap(v) { return Math.round(v / PX) * PX; }
function even(v, min) { return Math.max(min || PX, snap(v)); }
function alphaStep(a) { return clamp(Math.round(a * 4) / 4, 0, 1); }  /* nhấp nháy theo bậc palette, không mờ liên tục */
/* ---- Cache lớp tĩnh (đợt 8) ----
   Profile Chromium CPU x4: ~70% thời gian khung là raster canvas —
   nền phủ màn + dải tint trong suốt, texture clip/xếp ô, khung bậc
   thang, bóng canvas và sprite phóng x2 vẽ LẠI mỗi khung dù đứng yên.
   Lớp tĩnh render MỘT lần ở đúng cỡ đích (gốc chẵn, tắt làm mịn) rồi
   blit 1:1: pixel ra màn hình giống hệt đường vẽ cũ, lưới 2px nguyên.
   Trần byte + đuổi cũ nhất để cache không phình trên điện thoại. */
/* v26 chống đứng hình máy thật: cache LRU thật (Map) + trần thấp.
   Trước đây FIFO đuổi cả lớp đang dùng mỗi khung, buộc tạo lại canvas
   liên tục; tổng cache 88MB làm WebView điện thoại nghẽn GPU/bộ nhớ. */
var LAYER_CACHE = new Map(), LAYER_BYTES = 0;
function cachedLayer(key, w, h, paint) {
  var hit = LAYER_CACHE.get(key);
  if (hit) { LAYER_CACHE.delete(key); LAYER_CACHE.set(key, hit); return hit; }
  w = Math.max(PX, snap(w)); h = Math.max(PX, snap(h));
  var cv = document.createElement('canvas'); cv.width = w; cv.height = h;
  var g = cv.getContext('2d'); g.imageSmoothingEnabled = false;
  paint(g);
  LAYER_CACHE.set(key, cv); LAYER_BYTES += w * h * 4;
  while ((LAYER_BYTES > 12 * 1024 * 1024 || LAYER_CACHE.size > 420) && LAYER_CACHE.size > 1) {
    var k = LAYER_CACHE.keys().next().value, old = LAYER_CACHE.get(k);
    LAYER_CACHE.delete(k);
    if (old) { LAYER_BYTES -= old.width * old.height * 4; old.width = old.height = 0; }
  }
  return cv;
}
function blitLayer(c, cv, x, y) {
  c.imageSmoothingEnabled = false;
  c.drawImage(cv, snap(x), snap(y));   /* 1:1, không thu phóng */
}
function pxRect(c, x, y, w, h, col) {
  if (col) c.fillStyle = col;
  c.fillRect(snap(x), snap(y), even(w), even(h));
}
/* dither Bayer 2x2 (ô 2px): level 1=25% 2=50% 3=75% — bóng/sáng pixel thật thay lớp mờ */
var BAYER = [[0, 2], [3, 1]];
var DITHER_PAT = {};
function dither(c, x, y, w, h, col, level) {
  var key = col + '|' + level;
  if (!DITHER_PAT[key]) {
    var cv = document.createElement('canvas'); cv.width = cv.height = PX * 2;
    var g = cv.getContext('2d'); g.fillStyle = col;
    for (var j = 0; j < 2; j++) for (var i = 0; i < 2; i++)
      if (BAYER[j][i] < level) g.fillRect(i * PX, j * PX, PX, PX);
    DITHER_PAT[key] = c.createPattern(cv, 'repeat');
  }
  c.fillStyle = DITHER_PAT[key];
  c.fillRect(snap(x), snap(y), snap(w), snap(h));
}
function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
function hash(n) { var x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); }
function shade(hex, f) {
  var n = parseInt(hex.slice(1), 16), r = n >> 16, g = n >> 8 & 255, b = n & 255;
  function m(v) { return Math.max(0, Math.min(255, Math.round(f < 1 ? v * f : v + (255 - v) * (f - 1)))); }
  return 'rgb(' + m(r) + ',' + m(g) + ',' + m(b) + ')';
}
function grad(c, y1, y2, a) { return a; }   /* tương thích cũ: chỉ màu phẳng */
/* dải màu phẳng kiểu pixel */
function bands(c, x, y, w, h, colors, horizontal) {
  x = snap(x); y = snap(y); w = snap(w); h = snap(h);
  var n = colors.length, i;
  for (i = 0; i < n; i++) {
    c.fillStyle = colors[i];
    if (horizontal) c.fillRect(snap(x + w * i / n), y, snap(x + w * (i + 1) / n) - snap(x + w * i / n), h);
    else c.fillRect(x, snap(y + h * i / n), w, snap(y + h * (i + 1) / n) - snap(y + h * i / n));
  }
}
/* khung bậc thang pixel: góc cắt từng nấc 4px, không bo tròn mịn */
function rrPath(c, x, y, w, h, r) {
  x = snap(x); y = snap(y); w = snap(w); h = snap(h);
  r = Math.min(r || 0, 24, w / 2, h / 2);
  var s = PX * 2, n = Math.max(0, Math.round(r / s)), i;
  if (!n) { c.rect(x, y, w, h); return; }
  var R = n * s;
  c.moveTo(x + R, y);
  c.lineTo(x + w - R, y);
  for (i = 1; i <= n; i++) { c.lineTo(x + w - R + i * s, y + (i - 1) * s); c.lineTo(x + w - R + i * s, y + i * s); }
  c.lineTo(x + w, y + h - R);
  for (i = 1; i <= n; i++) { c.lineTo(x + w - (i - 1) * s, y + h - R + i * s); c.lineTo(x + w - i * s, y + h - R + i * s); }
  c.lineTo(x + R, y + h);
  for (i = 1; i <= n; i++) { c.lineTo(x + R - i * s, y + h - (i - 1) * s); c.lineTo(x + R - i * s, y + h - i * s); }
  c.lineTo(x, y + R);
  for (i = 1; i <= n; i++) { c.lineTo(x + (i - 1) * s, y + R - i * s); c.lineTo(x + i * s, y + R - i * s); }
  c.closePath();
}
function rr(c, x, y, w, h, r) { c.beginPath(); rrPath(c, x, y, w, h, r); }
/* Khung pixel TÔ ĐẶC (evenodd ngoài-trừ-trong) — thay mọi stroke:
   stroke canvas luôn khử răng cưa ở góc bậc và lệch nửa pixel khi
   lineWidth lẻ. thick chẵn; app.js nên dùng helper này cho panel/nút. */
function pxFrameRaw(c, x, y, w, h, r, col, thick) {
  var t = even(thick || PX);
  c.fillStyle = col; c.beginPath();
  rrPath(c, x, y, w, h, r);
  rrPath(c, snap(x) + t, snap(y) + t, snap(w) - t * 2, snap(h) - t * 2, Math.max(0, (r || 0) - t));
  c.fill('evenodd');
}
function pxFrame(c, x, y, w, h, r, col, thick) {
  if (snap(w) < PX || snap(h) < PX) return;
  /* hình khung chỉ phụ thuộc cỡ đã khóa lưới, không phụ thuộc chỗ đặt */
  blitLayer(c, cachedLayer(
    'frame|' + snap(w) + '|' + snap(h) + '|' + (r || 0) + '|' + col + '|' + even(thick || PX),
    snap(w), snap(h),
    function (g) { pxFrameRaw(g, 0, 0, w, h, r, col, thick); }), x, y);
}
/* đĩa/elip pixel: từng hàng 2px, mép răng cưa đúng lưới */
function pxEllipseRaw(c, x, y, rx, ry, col, ring) {
  c.fillStyle = col;
  ry = Math.max(PX, snap(ry)); rx = Math.max(PX, snap(rx));
  for (var dy = -ry; dy < ry; dy += PX) {
    var u = (dy + PX / 2) / ry, half = snap(rx * Math.sqrt(Math.max(0, 1 - u * u)));
    if (half < PX) continue;
    var th = rx >= 24 ? PX * 2 : PX;
    if (ring && Math.abs(dy) < ry - th) {
      var inner = snap(Math.max(0, rx - th) * Math.sqrt(Math.max(0, 1 - Math.pow((dy + PX / 2) / Math.max(PX, ry - th), 2))));
      c.fillRect(snap(x) - half, snap(y) + dy, Math.max(PX, half - inner), PX);
      c.fillRect(snap(x) + inner, snap(y) + dy, Math.max(PX, half - inner), PX);
    } else c.fillRect(snap(x) - half, snap(y) + dy, half * 2, PX);
  }
}
function pxEllipse(c, x, y, rx, ry, col, ring) {
  rx = Math.max(PX, snap(rx)); ry = Math.max(PX, snap(ry));
  blitLayer(c, cachedLayer('ell|' + rx + '|' + ry + '|' + col + '|' + (ring ? 1 : 0),
    rx * 2, ry * 2,
    function (g) { pxEllipseRaw(g, rx, ry, rx, ry, col, ring); }),
    snap(x) - rx, snap(y) - ry);
}
function ditherEllipse(c, x, y, rx, ry, col, level) {
  ry = Math.max(PX, snap(ry)); rx = Math.max(PX, snap(rx));
  var ox = snap(x) - rx, oy = snap(y) - ry;
  /* pha Bayer theo tọa độ tuyệt đối (mod 4) nằm trong khóa; render với
     translate ngược gốc nên ô dither trùng đúng đường vẽ cũ */
  blitLayer(c, cachedLayer(
    'dell|' + rx + '|' + ry + '|' + col + '|' + level + '|' +
      (((ox % 6) + 6) % 6) + '|' + (((oy % 6) + 6) % 6),
    rx * 2, ry * 2, function (g) {
      g.translate(-ox, -oy);
      for (var dy = -ry; dy < ry; dy += PX) {
        var u = (dy + PX / 2) / ry, half = snap(rx * Math.sqrt(Math.max(0, 1 - u * u)));
        if (half >= PX) dither(g, snap(x) - half, snap(y) + dy, half * 2, PX, col, level);
      }
    }), ox, oy);
}
function circ(c, x, y, r, col) { pxEllipse(c, x, y, r, r, col); }
function ell(c, x, y, rx, ry, col) { pxEllipse(c, x, y, rx, ry, col); }
/* đoạn thẳng pixel (ô vuông dọc đường) */
function line(c, x1, y1, x2, y2, col, w) {
  c.fillStyle = col; w = Math.max(PX, snap(w || PX));
  var d = Math.hypot(x2 - x1, y2 - y1), n = Math.max(1, Math.ceil(d / Math.max(PX, w * 0.75))), i;
  for (i = 0; i <= n; i++)
    c.fillRect(snap(x1 + (x2 - x1) * i / n - w / 2), snap(y1 + (y2 - y1) * i / n - w / 2), w, w);
}
function px(c, x, y, s, col) { c.fillStyle = col; s = even(s || PX * 2); c.fillRect(snap(x), snap(y), s, s); }
function sparkle(c, x, y, s, col) {           /* lấp lánh chữ thập pixel */
  c.fillStyle = col; x = snap(x); y = snap(y); s = Math.max(PX * 2, snap(s));
  c.fillRect(x - PX, y - s, PX * 2, s * 2); c.fillRect(x - s, y - PX, s * 2, PX * 2);
  c.fillRect(x - PX, y - PX, PX * 2, PX * 2);
}
function bubble(c, x, y, r, col) {
  pxEllipse(c, x, y, r, r, col || 'rgba(255,255,255,.85)', true);
  px(c, x - r * 0.45, y - r * 0.45, PX, 'rgba(255,255,255,1)');
}
function ripple(c, x, y, rx, alpha, col) {
  c.save(); c.globalAlpha = alphaStep(alpha); if (!c.globalAlpha) { c.restore(); return; }
  pxEllipse(c, x, y, rx, Math.max(PX * 2, rx * 0.20), col || '#ffffff', true);
  c.restore();
}

/* ---------------- Tải asset v6 (retry có backoff, không chết vĩnh viễn) ---------------- */
var IMGS = {}, RETRY_MS = [800, 2000, 5000, 12000, 30000, 60000];
function rec(path) {
  if (!IMGS[path]) {
    IMGS[path] = { path: path, img: null, ready: false, failed: false, loading: false,
                   attempts: 0, timer: null, timeout: null, token: 0, promise: null, settle: null };
    startLoad(IMGS[path]);
  }
  return IMGS[path];
}
function startLoad(r) {
  if (r.ready) return Promise.resolve(r);
  if (r.loading) return r.promise;
  if (r.timer) { clearTimeout(r.timer); r.timer = null; }
  r.loading = true; r.failed = false; r.attempts++;
  var token = ++r.token, img = new Image();
  r.img = img;
  if ('decoding' in img) img.decoding = 'async';
  r.promise = new Promise(function (resolve) { r.settle = resolve; });
  function current() { return r.token === token && r.loading; }
  function finish(ok) {
    if (!current()) return;
    if (r.timeout) { clearTimeout(r.timeout); r.timeout = null; }
    r.loading = false;
    if (ok) { r.ready = true; r.failed = false; }
    else {
      r.ready = false; r.failed = true;
      r.timer = setTimeout(function () { r.timer = null; startLoad(r); },
                           RETRY_MS[Math.min(r.attempts - 1, RETRY_MS.length - 1)]);
    }
    var settle = r.settle; r.settle = null;
    if (settle) settle(r);
  }
  img.onload = function () {
    if (!current()) return;
    if (!img.naturalWidth) return finish(false);
    if (img.decode) {
      var d; try { d = img.decode(); } catch (e) { d = null; }
      if (d && d.then) { d.then(function () { finish(true); },
                                function () { finish(!!img.naturalWidth); }); return; }
    }
    finish(true);
  };
  img.onerror = function () { finish(false); };
  r.timeout = setTimeout(function () { finish(false); }, 8000);
  img.src = (/^(assets-v8|assets-v11|assets-v13|assets-v16|assets-v22)\//.test(r.path) ? '' : 'assets-v6/') + r.path + '?v=28' + (r.attempts > 1 ? '&r=' + r.attempts + '-' + Date.now() : '');
  return r.promise;
}
function imgOf(path) { var r = rec(path); return r.ready ? r.img : null; }
/* tên code cũ -> file v6: cảnh/bể/cầu dùng bản env (hợp nền, neo chuẩn),
   icon/vật phẩm shop dùng bản ui, rác/kho báu dùng bản fish */
function resolve(name) {
  if (/\.png$/.test(name)) return name;
  if (name.indexOf('v8/') === 0) return 'assets-v8/' + name.slice(3) + '.png';   /* icon tính năng mới */
  if (name.indexOf('v13/') === 0) return 'assets-v13/' + name.slice(4) + '.png'; /* thủy quái/NPC/ngoại hình */
  if (name.indexOf('v16/') === 0) return 'assets-v16/' + name.slice(4) + '.png'; /* Hang Nước Ngầm */
  if (name.indexOf('v22/') === 0) return 'assets-v22/' + name.slice(4) + '.png'; /* logo chính mẫu 1 */
  if (name.indexOf('icons/') === 0) return 'ui/' + name + '.png';
  if (name.indexOf('items/') === 0) {
    var it = name.slice(6);
    if (/^(trash-|treasure)/.test(it)) return 'fish/' + it + '.png';
    return 'ui/' + name + '.png';
  }
  if (name.indexOf('ui/') === 0) return 'ui/textures/' + name.slice(3) + '.png';
  if (name === 'dock' || /^(corner-|prop-|tank-)/.test(name)) return 'env/' + name + '.png';
  return name + '.png';
}
function v6img(name) { return imgOf(resolve(name)); }
function asset(id) { return imgOf(id === 'hang' ? 'assets-v16/env/bg-hang.png' : 'env/bg-' + id + '.png'); }
/* v16: một chỗ duy nhất biết món nào nằm ở assets-v16, app không rải điều kiện hang */
function locBadge(id) { return id === 'hang' ? 'v16/icons/hang' : 'v8/badges/set-' + id; }
function cupArt(id) { return id === 'mach-long' ? 'v16/cups/mach-long-cup' : 'v13/cups/' + id + '-cup'; }
function rodArt(id) { return id === 'mach' ? 'v16/items/rod-mach' : 'items/rod-' + id; }
function baitArt(id) { return id === 'dom' ? 'v16/items/bait-dom' : 'items/bait-' + id; }

/* ---------------- Pipeline sprite pixel 100% (v8) ----------------
   Buffer native = 1/2 cỡ đích. Thu nhỏ cá 160->84 native, icon 42->17,
   cover crop, xoay: nearest chọn pixel Ở NATIVE rồi phóng x2, nên mọi
   pixel ra màn hình là ô 2x2 nguyên, không 1px/mờ. Xoay khóa bậc
   1/64 vòng (5,625 độ) và cache theo (ảnh, vùng, cỡ, lật, bậc xoay,
   bậc mờ dither, bóng) — frame sau chỉ blit. */
var PX_CACHE = new Map(), PX_BYTES = 0, PX_SEQ = 0;
function quantRot(rot) {
  var q = Math.round((rot || 0) / (Math.PI / 32));
  return q * Math.PI / 32;
}
function spriteBuffer(src, sx, sy, sw, sh, dw, dh, flip, rot, alpha, shadow) {
  var nw = Math.max(1, even(dw) / PX), nh = Math.max(1, even(dh) / PX);
  var q = Math.round((rot || 0) / (Math.PI / 32));
  var a = alpha === undefined || alpha >= 0.875 ? 4 : alpha >= 0.625 ? 3 : alpha >= 0.375 ? 2 : alpha >= 0.125 ? 1 : 0;
  if (!a) return null;
  if (!src._ccPxId) src._ccPxId = ++PX_SEQ;
  var key = [src._ccPxId, sx, sy, sw, sh, nw, nh, flip ? 1 : 0, q, a, shadow ? 1 : 0].join('|');
  var pxHit = PX_CACHE.get(key);
  if (pxHit) { PX_CACHE.delete(key); PX_CACHE.set(key, pxHit); return pxHit; }
  var ang = q * Math.PI / 32;
  var bw = q ? Math.ceil(Math.abs(nw * Math.cos(ang)) + Math.abs(nh * Math.sin(ang))) + 2 : nw;
  var bh = q ? Math.ceil(Math.abs(nw * Math.sin(ang)) + Math.abs(nh * Math.cos(ang))) + 2 : nh;
  var cv = document.createElement('canvas'); cv.width = bw; cv.height = bh;
  var g = cv.getContext('2d'); g.imageSmoothingEnabled = false;
  g.translate(bw / 2, bh / 2);
  if (q) g.rotate(ang);
  if (flip) g.scale(-1, 1);
  g.drawImage(src, sx, sy, sw, sh, -nw / 2, -nh / 2, nw, nh);
  g.setTransform(1, 0, 0, 1, 0, 0);
  /* v28: alpha cứng 0/255 + lượng tử màu 5 bit/kênh — gradient nướng
     trong tranh nền/logo thành dải màu pixel, mép không còn mờ. */
  try {
    var idata = g.getImageData(0, 0, bw, bh), pxd = idata.data;
    for (var pi = 0; pi < pxd.length; pi += 4) {
      if (pxd[pi + 3] < 128) { pxd[pi + 3] = 0; continue; }
      pxd[pi + 3] = 255;
      pxd[pi] &= 248; pxd[pi + 1] &= 248; pxd[pi + 2] &= 248;
    }
    g.putImageData(idata, 0, 0);
  } catch (e) { /* canvas nhiễm bẩn: giữ nguyên, vẫn nearest */ }
  if (shadow) {   /* silhouette đặc từ alpha cứng của chính sprite, không bóng mờ */
    g.globalCompositeOperation = 'source-in';
    g.fillStyle = '#082634'; g.fillRect(0, 0, bw, bh);
    g.globalCompositeOperation = 'source-over';
  }
  if (a < 4) {    /* mờ = đục lỗ dither Bayer ở native, alpha vẫn cứng 0/255 */
    g.globalCompositeOperation = 'destination-out'; g.fillStyle = '#000';
    for (var j = 0; j < bh; j++) for (var i = 0; i < bw; i++)
      if (BAYER[j & 1][i & 1] >= a) g.fillRect(i, j, 1, 1);
    g.globalCompositeOperation = 'source-over';
  }
  /* phóng x2 nearest MỘT lần ở đây: khung sau blit 1:1 thay vì bắt
     raster thu phóng lại nền 720x824 / bản đồ / icon mỗi khung */
  var fin = document.createElement('canvas');
  fin.width = bw * PX; fin.height = bh * PX;
  var fg = fin.getContext('2d'); fg.imageSmoothingEnabled = false;
  fg.drawImage(cv, 0, 0, bw * PX, bh * PX);
  var entry = { cv: fin, w: bw * PX, h: bh * PX };
  PX_CACHE.set(key, entry); PX_BYTES += bw * bh * PX * PX * 4;
  while ((PX_BYTES > 16 * 1024 * 1024 || PX_CACHE.size > 520) && PX_CACHE.size > 1) {
    var k2 = PX_CACHE.keys().next().value, old2 = PX_CACHE.get(k2);
    PX_CACHE.delete(k2);
    if (old2) { PX_BYTES -= old2.w * old2.h * 4; old2.cv.width = old2.cv.height = 0; }
  }
  return entry;
}
function blit(c, buf, x, y) {
  if (!buf) return false;
  c.imageSmoothingEnabled = false;
  c.drawImage(buf.cv, snap(x), snap(y));   /* đã đúng cỡ đích: 1:1 */
  return true;
}
/* sprite neo tâm: bóng cứng lệch chẵn vẽ trước, rồi sprite */
function drawSprite(c, src, sx, sy, sw, sh, cx, cy, dw, dh, o) {
  o = o || {};
  var buf = spriteBuffer(src, sx, sy, sw, sh, dw, dh, o.flip, o.rot, o.alpha, false);
  if (!buf) return false;
  if (o.shadow) {
    var sh2 = spriteBuffer(src, sx, sy, sw, sh, dw, dh, o.flip, o.rot, o.alpha, true);
    c.save(); c.globalAlpha = 0.25;
    blit(c, sh2, cx - buf.w / 2 + PX, cy - buf.h / 2 + PX);
    c.restore();
  }
  return blit(c, buf, cx - buf.w / 2, cy - buf.h / 2);
}
function drawSpriteAt(c, src, x, y, dw, dh, o) {
  o = o || {};
  var buf = spriteBuffer(src, 0, 0, src.naturalWidth || src.width,
                         src.naturalHeight || src.height, dw, dh, o.flip, 0, o.alpha, false);
  if (o.shadow && buf) {
    c.save(); c.globalAlpha = 0.25;
    blit(c, spriteBuffer(src, 0, 0, src.naturalWidth || src.width, src.naturalHeight || src.height,
                         dw, dh, o.flip, 0, o.alpha, true), snap(x) + PX, snap(y) + PX);
    c.restore();
  }
  return blit(c, buf, x, y);
}
function drawCover(c, img, x, y, w, h, focalY) {
  var ir = img.naturalWidth / img.naturalHeight, tr = w / h, sw, sh, sx, sy;
  if (ir > tr) { sh = img.naturalHeight; sw = sh * tr; sx = (img.naturalWidth - sw) / 2; sy = 0; }
  else {
    sw = img.naturalWidth; sh = sw / tr; sx = 0;
    var f = focalY === undefined ? 0.5 : focalY;
    sy = clamp(img.naturalHeight * f - sh * f, 0, img.naturalHeight - sh);
  }
  /* crop ở native rồi phóng x2: cover không kéo lệch lưới nữa */
  blit(c, spriteBuffer(img, Math.round(sx), Math.round(sy), Math.round(sw), Math.round(sh),
                       even(w), even(h), false, 0, undefined, false), x, y);
}
function drawImg(c, path, cx, cy, w, h, o) {
  o = o || {}; var img = typeof path === 'string' ? v6img(path) : path;
  if (!img) return false;
  h = h || w;
  var ir = (img.naturalWidth || img.width) / (img.naturalHeight || img.height), dw = w, dh = w / ir;
  if (dh > h) { dh = h; dw = h * ir; }
  dw = even(dw); dh = even(dh);
  return drawSprite(c, img, 0, 0, img.naturalWidth || img.width,
                    img.naturalHeight || img.height, snap(cx), snap(cy), dw, dh, o);
}
function icon(c, name, cx, cy, size, o) { return drawImg(c, 'icons/' + name, cx, cy, size, size, o); }
function item(c, name, cx, cy, w, h, o) { return drawImg(c, 'items/' + name, cx, cy, w, h || w, o); }
function drawAnchored(c, path, x, y, h, ax, ay, o) {
  o = o || {}; var img = v6img(path); if (!img) return null;
  h = Math.max(PX, snap(h));
  var w = Math.max(PX, snap(h * img.naturalWidth / img.naturalHeight));
  var left = snap(x - w * ax), top = snap(y - h * ay);
  drawSpriteAt(c, img, left, top, w, h, o);
  return { x: left, y: top, w: w, h: h };
}
var PATTERNS = {};
function texture(c, name, x, y, w, h, r, overlay) {
  x = snap(x); y = snap(y); w = snap(w); h = snap(h);
  if (w < PX || h < PX) return;
  var img = imgOf('ui/textures/' + name + '.png');
  /* ô texture neo tọa độ tuyệt đối: pha mod 256 trong khóa. Ảnh chưa
     tải xong là khóa khác nên không bao giờ kẹt bản màu phẳng. */
  var key = 'tex|' + name + '|' + w + '|' + h + '|' + (r || 0) + '|' + (overlay || '') +
    '|' + (img ? 1 : 0) + '|' + (((x % 252) + 252) % 252) + '|' + (((y % 252) + 252) % 252);
  blitLayer(c, cachedLayer(key, w, h, function (g) {
    g.translate(-x, -y);
    textureRaw(g, name, x, y, w, h, r, overlay, img);
  }), x, y);
}
function textureRaw(c, name, x, y, w, h, r, overlay, img) {
  var base = { 'paper-cream':'#f3dfb8', 'wood-light':'#c08a52',
               'fabric-teal':'#176276', 'wood-dark-teal':'#123d4a' }[name] || '#f3dfb8';
  c.save(); c.imageSmoothingEnabled = false;
  if (r) { rr(c, x, y, w, h, r); c.clip(); } else { c.beginPath(); c.rect(x, y, w, h); c.clip(); }
  c.fillStyle = base; c.fillRect(x, y, w, h);
  if (img) {
    if (!PATTERNS[name]) {
      var cv = document.createElement('canvas'); cv.width = cv.height = 252;   /* native 84 x3 */
      var g = cv.getContext('2d'); g.imageSmoothingEnabled = false;
      var sm = document.createElement('canvas'); sm.width = sm.height = 84;
      sm.getContext('2d').drawImage(img, 0, 0, 84, 84);
      g.drawImage(sm, 0, 0, 252, 252);
      PATTERNS[name] = cv;
    }
    var tile = PATTERNS[name], tx, ty;
    /* v9: texture chỉ còn là vân nhẹ trên màu phẳng, không tranh chữ. */
    c.globalAlpha = 0.25;
    for (ty = Math.floor(y / 252) * 252; ty < y + h; ty += 252)
      for (tx = Math.floor(x / 252) * 252; tx < x + w; tx += 252)
        if (tx + 252 > x && ty + 252 > y) c.drawImage(tile, tx, ty);
  }
  c.globalAlpha = 1;
  if (overlay) { c.fillStyle = overlay; c.fillRect(x, y, w, h); }
  c.restore();
}

/* ---------------- Cá v6: 3 khung ping-pong, variant file riêng, bóng đen đục ---------------- */
var SIL_CACHE = {};
function silhouetteStrip(img, id) {
  if (SIL_CACHE[id]) return SIL_CACHE[id];
  var cv = document.createElement('canvas');
  cv.width = img.naturalWidth; cv.height = img.naturalHeight;
  var g = cv.getContext('2d'); g.imageSmoothingEnabled = false; g.drawImage(img, 0, 0);
  g.globalCompositeOperation = 'source-atop';
  g.fillStyle = '#0c1f2c'; g.fillRect(0, 0, cv.width, cv.height);   /* đục 100%, alpha cứng giữ dáng */
  SIL_CACHE[id] = cv; return cv;
}
function fishFrameIndex(t, phase, ms) {
  var seq = [0, 1, 2, 1];
  var n = Math.floor((t + (phase || 0) * 0.37) / ((ms || 160) / 1000));
  return seq[((n % 4) + 4) % 4];
}
function fishGeometry(sp, x, y, size, dir, opts, frame) {
  var m = FISH_META[sp.id] || [160, 110, [[0.04,0.5],[0.04,0.5],[0.04,0.5]]];
  var L = size, H = size * m[1] / m[0], maxH = opts.maxH || size * 0.85;
  if (H > maxH) { H = maxH; L = H * m[0] / m[1]; }
  if (opts.scaleX !== undefined) L *= clamp(opts.scaleX, 0.18, 1);  /* quay đầu v15 */
  L = Math.max(4, snap(L)); H = Math.max(4, snap(H));
  var mo = m[2][frame], mx = (dir || 1) > 0 ? 1 - mo[0] : mo[0];   /* ảnh đầu trái */
  var lx = (mx - 0.5) * L, ly = (mo[1] - 0.5) * H, rot = quantRot(opts.rot);   /* miệng khớp bậc xoay thật */
  return { L: L, H: H, cell: m, frame: frame,
           mouthX: x + lx * Math.cos(rot) - ly * Math.sin(rot),
           mouthY: y + lx * Math.sin(rot) + ly * Math.cos(rot) };
}
function drawFish(c, sp, variant, x, y, size, dir, t, opts) {
  opts = opts || {};
  if (!sp) return null;
  if (sp.monsterArt || MONSTER_META[sp.id]) return drawMonster(c, sp.monsterArt || sp.id, x, y, size, dir, t, opts);
  var base = (sp.loc === 6 ? 'assets-v16/fish/' : 'fish/') + sp.id;
  var file = base + (variant === 'vang' ? '-golden' : variant === 'cauvong' ? '-rainbow' : '') + '.png';
  var img = imgOf(file);
  if (!img && variant) img = imgOf(base + '.png');   /* variant đang tải lười: tạm bản thường, không prototype */
  if (!img) return null;
  var frame = opts.still ? 1 : fishFrameIndex(t, opts.phase, opts.frameMs);
  var geo = fishGeometry(sp, x, y, size, dir, opts, frame), L = geo.L, H = geo.H;
  var src = opts.silhouette ? silhouetteStrip(img, sp.id + (variant ? '-' + variant : '')) : img;
  x = snap(x); y = snap(y);
  /* bóng + lấp lánh ở toạ độ màn hình (không xoay theo cá nên không khử răng cưa) */
  if (!opts.silhouette && !opts.noShadow)
    pxEllipse(c, x, y + H * 0.52, L * 0.36, Math.max(4, H * 0.08), 'rgba(4,35,55,.20)');
  drawSprite(c, src, frame * geo.cell[0], 0, geo.cell[0], geo.cell[1], x, y, L, H,
             { flip: (dir || 1) > 0, rot: opts.rot, alpha: opts.alpha });
  if (!opts.silhouette && (variant || sp.rarity >= 3 || opts.glow)) {
    var col = variant === 'cauvong' ? '#c99aff' : variant === 'vang' || sp.rarity >= 4 ? '#ffe08a' : '#9fe8f2', si;
    for (si = 0; si < 7; si++) {
      var sa = si * 2.4 + sp.index, tw = Math.abs(Math.sin(t * 4 + si * 1.7));
      if (tw < 0.25) continue;
      sparkle(c, x + Math.cos(sa) * L * (0.34 + hash(si + sp.index) * 0.22),
              y + Math.sin(sa * 1.3) * Math.max(H, L * 0.3) * 0.62, 4 + Math.round(tw * 2) * 2, col);
    }
  }
  return geo;
}

/* ---------------- V13: thủy quái, ngoại hình, NPC ----------------
   Số đo chép từ assets-v13/manifest-v13.json: strip 3 khung đầu TRÁI,
   miệng cố định theo khung; mask áo/mũ cùng tên 23 frame v11. */
var MONSTER_META = {
 'cu-tre':[282,160,[[0.0547,0.4915],[0.0547,0.4915],[0.0547,0.4915]]],
 'cu-tre-con':[174,103,[[0.0559,0.4752],[0.0559,0.4752],[0.0559,0.4752]]],
 'thuong-luong':[309,116,[[0.0274,0.5793],[0.0274,0.5793],[0.0274,0.5793]]],
 'thuong-luong-con':[186,90,[[0.0335,0.54],[0.0335,0.54],[0.0335,0.54]]],
 'sen-ma':[262,164,[[0.031,0.5854],[0.031,0.5854],[0.031,0.5854]]],
 'sen-ma-con':[170,108,[[0.0369,0.6167],[0.0369,0.6167],[0.0369,0.6167]]],
 'thuy-quai-song':[305,127,[[0.0245,0.5811],[0.0245,0.5811],[0.0245,0.5811]]],
 'thuy-quai-song-con':[190,71,[[0.0303,0.5523],[0.0303,0.5523],[0.0303,0.5523]]],
 'ong-kinh':[298,157,[[0.0277,0.4153],[0.0277,0.4153],[0.0277,0.4153]]],
 'ong-kinh-con':[173,101,[[0.0608,0.6479],[0.0608,0.6479],[0.0608,0.6479]]],
 'nguyet-long':[278,171,[[0.0519,0.7321],[0.0519,0.7321],[0.0519,0.7321]]],
 'nguyet-long-con':[182,101,[[0.0407,0.615],[0.0407,0.615],[0.0407,0.615]]],
 'mach-long':[346,183,[[0.1243,0.5793],[0.1243,0.5657],[0.1243,0.552]]],
 'mach-long-con':[218,137,[[0.1193,0.5496],[0.1193,0.5314],[0.1193,0.5131]]] };
function drawMonster(c, id, x, y, size, dir, t, opts) {
  opts = opts || {}; var m = MONSTER_META[id]; if (!m) return null;
  var img = imgOf((id.indexOf('mach-long') === 0 ? 'assets-v16/monsters/' : 'assets-v13/monsters/') + id + '.png'); if (!img) return null;
  var frame = opts.still ? 1 : fishFrameIndex(t, opts.phase, opts.frameMs || 190);
  var L = size, H = size * m[1] / m[0], maxH = opts.maxH || size * 0.9;
  if (H > maxH) { H = maxH; L = H * m[0] / m[1]; }
  if (opts.scaleX !== undefined) L *= clamp(opts.scaleX, 0.18, 1);  /* quay đầu quái */
  L = Math.max(4, snap(L)); H = Math.max(4, snap(H));
  var mo = m[2][frame], mx = (dir || 1) > 0 ? 1 - mo[0] : mo[0];
  var lx = (mx - 0.5) * L, ly = (mo[1] - 0.5) * H, rot = quantRot(opts.rot);
  var geo = { L:L, H:H, cell:m, frame:frame,
    mouthX: x + lx * Math.cos(rot) - ly * Math.sin(rot),
    mouthY: y + lx * Math.sin(rot) + ly * Math.cos(rot) };
  var src = opts.silhouette ? silhouetteStrip(img, 'monster-' + id) : img;
  if (!opts.silhouette && !opts.noShadow)
    pxEllipse(c, snap(x), snap(y) + H * 0.52, L * 0.36, Math.max(4, H * 0.07), 'rgba(4,35,55,.22)');
  drawSprite(c, src, frame * m[0], 0, m[0], m[1], snap(x), snap(y), L, H,
             { flip:(dir || 1) > 0, rot:opts.rot, alpha:opts.alpha });
  return geo;
}
var COSMETICS_NOW = { shirt:'ao-teal', hat:'mu-rom', cat:'meo-trong', bobber:'phao-go' };
function setCosmetics(eq) {
  if (!eq) return Object.assign({}, COSMETICS_NOW);
  ['shirt','hat','cat','bobber'].forEach(function (k) { if (eq[k]) COSMETICS_NOW[k] = eq[k]; });
  preloadCosmetics();
  return Object.assign({}, COSMETICS_NOW);
}
/* v24: đồ đã mặc phải CỐ ĐỊNH mọi frame. Trước đây mask áo/mũ và overlay
   Mochi tải lười: frame nào mask chưa về thì vẽ đồ gốc, frame sau lại đồ
   mới -> nhấp nháy đồ cũ, nhất là lúc thở đổi frame / mới mua / reload
   (syncCosmetics cũng chưa gọi lúc boot). Nay tải sẵn toàn bộ mask +
   overlay của món đang mặc ngay khi set/boot (trong loading 10-30s là
   xong), recolor sẵn mọi frame người theo combo đang mặc. */
var COSMETIC_PRELOAD_KEY = '';
function preloadCosmetics() {
  var key = COSMETICS_NOW.shirt + '|' + COSMETICS_NOW.hat + '|' + COSMETICS_NOW.cat;
  if (key === COSMETIC_PRELOAD_KEY) return;
  COSMETIC_PRELOAD_KEY = key;
  var files = [], seen = {};
  Object.keys(ACTORS.char).forEach(function (k) {
    ACTORS.char[k].frames.forEach(function (f) {
      if (!seen[f.file]) { seen[f.file] = 1; files.push(f); }
    });
  });
  files.forEach(function (f) { rec('assets-v13/cosmetics/masks/' + f.file); });
  if (COSMETICS_NOW.cat !== 'meo-trong')
    ['idle','watch','startled','happy'].forEach(function (st) {
      rec('assets-v13/cat/' + COSMETICS_NOW.cat + '-' + st + '.png');
    });
  if (COSMETICS_NOW.bobber) v6img('v13/floats/' + COSMETICS_NOW.bobber);
  /* Mask về thì recolor sẵn từng frame theo combo hiện tại (chia nhỏ
     theo nhịp để không khựng một cục); frame nào chưa kịp vẫn recolor
     đồng bộ trong charSprite như cũ nên không bao giờ tụt đồ gốc. */
  var shirt = COSMETICS_NOW.shirt, hat = COSMETICS_NOW.hat, i = 0;
  (function step() {
    if (COSMETICS_NOW.shirt !== shirt || COSMETICS_NOW.hat !== hat) return;
    var n = 0;
    while (i < files.length && n < 3) {
      var f = files[i++], img = imgOf(f.src || 'actors/' + f.file);
      if (img) { charSprite(img, f.file); n++; }
    }
    if (i < files.length) setTimeout(step, 30);
  })();
}
function cosmeticsReady() {
  if (COSMETICS_NOW.cat !== 'meo-trong') {
    var ok = ['idle','watch','startled','happy'].every(function (st) {
      return !!imgOf('assets-v13/cat/' + COSMETICS_NOW.cat + '-' + st + '.png');
    });
    if (!ok) return false;
  }
  return true;
}
var SHIRT_PAL = { 'ao-do':{h:4,s:0.62,l_scale:1,l_add:0},
  'ao-vang':{h:44,s:0.8,l_scale:1.12,l_add:0.05},
  'ao-tim':{h:268,s:0.48,l_scale:1,l_add:0.02},
  'ao-hong':{h:335,s:0.62,l_scale:1.06,l_add:0.04} };
var HAT_PAL = {
  'mu-do':{hat:{h:6,s:0.62,l_scale:0.86,l_add:0},band:{h:44,s:0.75,l_scale:1.25,l_add:0.08}},
  'mu-xanh':{hat:{h:205,s:0.55,l_scale:0.88,l_add:0},band:null},
  'mu-tim':{hat:{h:272,s:0.46,l_scale:0.88,l_add:0},band:{h:44,s:0.75,l_scale:1.25,l_add:0.08}} };
var RECOLOR_CACHE = {};
/* Thuật toán nguyên của assets-v13/cosmetics/cosmetics-swap.js, cache
   theo frame|áo|mũ; mask chưa về thì vẽ gốc một nhịp, khung sau tự đúng. */
function recolorChar(img, maskImg, shirt, hat) {
  var cv = document.createElement('canvas'); cv.width = img.naturalWidth; cv.height = img.naturalHeight;
  var g = cv.getContext('2d'); g.drawImage(img, 0, 0);
  var mc = document.createElement('canvas'); mc.width = cv.width; mc.height = cv.height;
  mc.getContext('2d').drawImage(maskImg, 0, 0);
  var d = g.getImageData(0, 0, cv.width, cv.height);
  var m = mc.getContext('2d').getImageData(0, 0, cv.width, cv.height).data;
  function apply(i, p) {
    if (!p) return;
    var r = d.data[i]/255, gg = d.data[i+1]/255, b = d.data[i+2]/255;
    var mx = Math.max(r, gg, b), mn = Math.min(r, gg, b), l = (mx+mn)/2;
    l = Math.min(0.94, Math.max(0.03, l*p.l_scale + p.l_add));
    var h = p.h/360, s = p.s, q = l < 0.5 ? l*(1+s) : l+s-l*s, pp = 2*l-q;
    function f(tt) { tt = (tt%1+1)%1;
      return tt < 1/6 ? pp+(q-pp)*6*tt : tt < 1/2 ? q : tt < 2/3 ? pp+(q-pp)*(2/3-tt)*6 : pp; }
    d.data[i] = Math.round(f(h+1/3)*255); d.data[i+1] = Math.round(f(h)*255);
    d.data[i+2] = Math.round(f(h-1/3)*255);
  }
  for (var i = 0; i < d.data.length; i += 4) {
    if (!d.data[i+3]) continue;
    if (m[i] > 127) apply(i, shirt);
    else if (m[i+1] > 127) apply(i, hat && hat.hat);
    else if (m[i+2] > 127) apply(i, hat && hat.band);
  }
  g.putImageData(d, 0, 0); return cv;
}
function charSprite(img, file) {
  var shirt = SHIRT_PAL[COSMETICS_NOW.shirt], hat = HAT_PAL[COSMETICS_NOW.hat];
  if (!shirt && !hat) return img;
  var key = file + '|' + COSMETICS_NOW.shirt + '|' + COSMETICS_NOW.hat;
  if (RECOLOR_CACHE[key]) return RECOLOR_CACHE[key];
  var mask = imgOf('assets-v13/cosmetics/masks/' + file);
  if (!mask) return img;
  try { return RECOLOR_CACHE[key] = recolorChar(img, mask, shirt, hat); }
  catch (e) { return img; }
}
var CAT_OVERLAY = { 'cat-idle-1.png':'idle', 'cat-watch-3.png':'watch',
                    'cat-startled-1.png':'startled', 'cat-happy-1.png':'happy' };
function drawNPC(c, id, x, floor, k) {
  var img = imgOf('assets-v13/npcs/' + id + '.png'); if (!img) return null;
  var h = snap(288 * (k || 1)), w = snap(h * img.naturalWidth / img.naturalHeight);
  var left = snap(x - w * 0.5), top = snap(floor - h * 0.975);
  pxEllipse(c, x, floor + 4, 52 * (k || 1), 8 * (k || 1), 'rgba(25,38,45,.24)');
  drawSpriteAt(c, img, left, top, w, h);
  return { x:left, y:top, w:w, h:h, cx:x, floor:floor };
}

/* ---------------- Nhân vật + mèo: frame thật theo manifest ---------------- */
var FIGHT_STATS = { frames: 0, seatedFrames: 0, substitutions: 0, missingFrames: 0 };
var FIGHT_DRAW_DEPTH = 0, LAST_FIGHT_DRAW = null, LAST_CHAR_DRAW = null, LAST_CAT_DRAW = null;
function actorFiles() {
  var out = [], seen = {};
  function add(f) { if (!seen[f]) { seen[f] = 1; out.push(f); } }
  ['char', 'cat'].forEach(function (who) {
    Object.keys(ACTORS[who]).forEach(function (k) {
      ACTORS[who][k].frames.forEach(function (f) { add(f.src || 'actors/' + f.file); });
    });
  });
  add('assets-v11/actors/stool.png');
  return out;
}
function fightAssetsState() {
  var files = actorFiles(), ready = 0, failed = [], loading = [];
  files.forEach(function (f) {
    var r = IMGS[f];
    if (r && r.ready) ready++;
    else if (r && r.failed && !r.loading) failed.push(f);
    else loading.push(f);
  });
  return { ready: ready, total: files.length, allReady: ready === files.length,
           failed: failed, loading: loading };
}
function preloadFight() {
  var rounds = actorFiles().map(function (f) { return startLoad(rec(f)); });
  return Promise.all(rounds).then(function () { return fightAssetsState(); });
}
preloadFight();   /* v11: 23 frame người + ghế + mèo tải ngay khi mở; nền/cá/UI lười theo màn */
function pickFrame(anim, elapsed, t) {   /* v7: chỉ còn quăng cần dùng chuỗi này */
  var n = anim.frames.length, i;
  if (anim.loop) i = Math.floor((elapsed === undefined || elapsed === null ? t : elapsed) * anim.fps);
  else i = Math.floor((elapsed || 0) * anim.fps);
  if (anim.loop) return ((i % n) + n) % n;
  return clamp(i, 0, n - 1);
}
/* V7 — CHILL: mỗi trạng thái MỘT frame chính đứng yên. Các frame trong bộ
   v6 khác nhau cả chân/ghế/mặt/tay nên loop 4-10fps nhìn nhún/nhấp nháy
   (kể cả frame chớp mắt idle-3 cũng đổi chân) — yên hẳn tốt hơn nhún.
   Chỉ hai chuỗi một-lần còn lại: quăng cần (cast, theo castU thật) và
   cá thoát (escaped: tiếc 0,35s rồi đứng buồn). Selector thuần này là
   nguồn duy nhất quyết frame sẽ vẽ; test/đo gọi qua CCArt.actorFrame. */
var ACTOR_FRAME = {
  char: { idle:0, hook:1, pullLight:0, pullHard:0, yanked:0, balance:0,
          danger:0, win:0, snapped:1, happy:0 },
  cat: { idle:0, watch:2, startled:0, happy:0 }
};
function actorFrame(who, name, t, elapsed) {
  if (!ACTORS[who][name]) name = 'idle';
  var anim = ACTORS[who][name], idx;
  if (who === 'char' && anim.frames[0].duration_s) {
    /* v11: duration_s từng frame trong manifest. Ngồi thở theo T tuyệt
       đối (elapsed null): 3,78s/vòng = manifest 2,7s làm chậm 1,4 lần,
       đầu/vai nhích trong tranh, chân/ghế cố định, không nhún sprite.
       Chuỗi một lần/pose giằng co theo elapsed (stateT/castU đã quy đổi). */
    var total = 0, i;
    anim.frames.forEach(function (f) { total += f.duration_s; });
    var e = (elapsed === undefined || elapsed === null) ? (t || 0) : elapsed;
    e = anim.loop ? ((e % total) + total) % total : clamp(e, 0, total - 0.0001);
    idx = anim.frames.length - 1;
    for (i = 0; i < anim.frames.length; i++) {
      if (e < anim.frames[i].duration_s) { idx = i; break; }
      e -= anim.frames[i].duration_s;
    }
  } else idx = ACTOR_FRAME[who][name] || 0;
  idx = clamp(idx, 0, anim.frames.length - 1);
  return { name: name, index: idx, file: anim.frames[idx].file };
}
/* Vẽ 1 frame neo ở chân, KHÔNG xoay/nén (giữ lưới pixel), chỉ dịch chẵn.
   Frame chưa sẵn thì mượn frame khác CÙNG tư thế, rồi tư thế đứng kề —
   trong giằng co tuyệt đối không tụt về idle ngồi. */
var ADJACENT = {
  hook:['pullLight','balance','pullHard','yanked','danger'],
  pullLight:['balance','hook','pullHard','yanked','danger'],
  pullHard:['pullLight','danger','balance','hook','yanked'],
  yanked:['pullLight','hook','balance','danger','pullHard'],
  balance:['pullLight','hook','pullHard','yanked','danger'],
  danger:['pullHard','yanked','pullLight','balance','hook'],
  win:['happy','hook','balance','pullLight'], snapped:['escaped','balance','danger'],
  escaped:['snapped','balance','pullLight'], happy:['win','balance'],
  cast:['hook','balance'], idle:['wait','balance'], wait:['idle','balance'],
  standUp:['cast','balance'], sitDown:['idle','balance']
};
function readyFrame(who, name, idx) {
  var anim = ACTORS[who][name]; if (!anim) return null;
  var order = [idx], i;
  for (i = 0; i < anim.frames.length; i++) if (i !== idx) order.push(i);
  for (i = 0; i < order.length; i++) {
    var f = anim.frames[order[i]], img = imgOf(f.src || 'actors/' + f.file);
    if (img) return { frame: f, img: img, index: order[i], name: name };
  }
  return null;
}
function drawActor(c, who, name, x, y, h, t, elapsed, offsetX, offsetY, before) {
  var sel = actorFrame(who, name, t, elapsed);
  name = sel.name;
  var idx = sel.index;
  var got = readyFrame(who, name, idx), substituted = false;
  if (!got && who === 'char') {
    var adj = ADJACENT[name] || ['balance'], i;
    for (i = 0; i < adj.length && !got; i++) got = readyFrame(who, adj[i], 0);
    substituted = !!got;
  }
  if (!got && who === 'cat') { got = readyFrame(who, 'idle', 0) || readyFrame(who, 'watch', 0); substituted = !!got; }
  if (!got) return null;
  h = Math.max(4, snap(h));
  var w = Math.max(4, snap(h * got.img.naturalWidth / got.img.naturalHeight));
  var fx = snap(x + (offsetX || 0)), fy = snap(y + (offsetY || 0));
  var left = snap(fx - w * got.frame.anchor[0]), top = snap(fy - h * got.frame.anchor[1]);
  var out = { rect: { x: left, y: top, w: w, h: h }, name: got.name, index: got.index,
              file: got.frame.file, substituted: substituted || got.name !== name, feet: { x: fx, y: fy } };
  if (got.frame.grip) {
    out.x = left + w * got.frame.grip[0]; out.y = top + h * got.frame.grip[1];
    out.reel = got.frame.reel ? { x: left + w * got.frame.reel[0], y: top + h * got.frame.reel[1] }
                              : { x: out.x - 14, y: out.y + 16 };
    out.rod_dir = got.frame.rod_dir; out.rod_behind = !!got.frame.rod_behind;
  }
  if (before) before(out);   /* cast-back: cần vẽ TRƯỚC người, không xuyên mặt/mũ */
  drawSpriteAt(c, who === 'char' ? charSprite(got.img, got.frame.file) : got.img, left, top, w, h);
  if (who === 'cat' && COSMETICS_NOW.cat !== 'meo-trong' && CAT_OVERLAY[got.frame.file]) {
    /* Chỉ đúng frame manifest đã căn; frame mượn không dán khăn lệch cổ. */
    var ov = imgOf('assets-v13/cat/' + COSMETICS_NOW.cat + '-' + CAT_OVERLAY[got.frame.file] + '.png');
    if (ov) drawSpriteAt(c, ov, left, top, w, h);
  }
  return out;
}
function drawStool(c, x, y, s) {
  /* v11: một ghế câu riêng, luôn cùng chỗ mọi tư thế (tâm = anchor-36
     logic, sàn = sàn người), vẽ trước người; đứng dậy ghế vẫn ở đó. */
  var img = imgOf('assets-v11/actors/stool.png'); if (!img) return;
  var h = 92 * s, w = h * img.naturalWidth / img.naturalHeight;
  drawSpriteAt(c, img, snap(x - 36 * s - w / 2), snap(y - h), w, h);
}
function drawCharacter(c, x, y, s, t, pose, o) {
  o = o || {};
  var name = ACTORS.char[pose] ? pose : pose === 'reel' || pose === 'fight' ? 'balance' : 'idle';
  if (FIGHT_DRAW_DEPTH > 0 && name === 'idle') FIGHT_STATS.seatedFrames++;
  pxEllipse(c, x + 6 * s, y + 4 * s, 62 * s, 9 * s, 'rgba(25,38,45,.24)');
  if (!o.noStool) drawStool(c, x, y, s);
  var r = drawActor(c, 'char', name, x, y, 308 * s, t, o.elapsed, o.offsetX, o.offsetY, o.before);
  if (r && !o.noRod && r.rod_dir) {   /* Hồ sơ/giới thiệu/welcome: cần thật trong tay */
    r._k = s; var g0 = rodGeometry(r, s, name, 0.12, 0); r.tip = g0.tip;
    drawRod(c, r, g0.ctrl, g0.tip, o.rodColor);
  }
  if (!r) return { x: x + 40 * s, y: y - 120 * s, reel: { x: x + 56 * s, y: y - 112 * s }, missing: true };
  LAST_CHAR_DRAW = { pose: r.name, file: r.file, frame: r.index };
  return r;
}
function drawCat(c, x, y, s, t, happy) {
  pxEllipse(c, x, y + 4 * s, 44 * s, 8 * s, 'rgba(25,38,45,.20)');
  var r = drawActor(c, 'cat', happy ? 'happy' : 'idle', x, y, 152 * s * 0.92, t, null);
  if (r) LAST_CAT_DRAW = { pose: r.name, file: r.file, frame: r.index };
}
function drawCatState(c, x, y, s, t, state, happy, elapsed) {
  var name = state && ACTORS.cat[state] ? state : happy ? 'happy' : 'idle';
  pxEllipse(c, x, y + 4 * s, 44 * s, 8 * s, 'rgba(25,38,45,.20)');
  var r = drawActor(c, 'cat', name, x, y, 152 * s * 0.92, t,
            name === 'startled' ? (elapsed === undefined ? 0.2 : elapsed) : null);
  if (r) LAST_CAT_DRAW = { pose: r.name, file: r.file, frame: r.index };
}
function drawFightCharacter(c, x, y, s, t, anim, before) {
  anim = anim || {};
  FIGHT_DRAW_DEPTH++;
  try {
    FIGHT_STATS.frames++;
    var requested = ACTORS.char[anim.pose] && anim.pose !== 'idle' ? anim.pose : 'balance';
    pxEllipse(c, x + (anim.offsetX || 0) * 0.7 + 6 * s, y + 4 * s, 64 * s, 9 * s, 'rgba(25,38,45,.26)');
    drawStool(c, x, y, s);
    var el = anim.stateT === undefined ? 0 : anim.stateT;
    if (requested === 'hook' && anim.state !== 'bite') el += 0.10;  /* đã đứng từ bite, bỏ frame rise */
    var r = drawActor(c, 'char', requested, x, y, 308 * s, t, el, anim.offsetX, anim.offsetY, before);
    if (!r) {
      FIGHT_STATS.missingFrames++;
      LAST_FIGHT_DRAW = { requestedPose: requested, drawnPose: null, file: null, standing: false, missing: true };
      return { x: x + 52 * s, y: y - 130 * s, reel: { x: x + 70 * s, y: y - 118 * s }, missing: true };
    }
    if (r.name === 'idle' || r.name === 'wait' || r.name === 'sitDown') FIGHT_STATS.seatedFrames++;
    if (r.substituted) FIGHT_STATS.substitutions++;
    LAST_FIGHT_DRAW = { requestedPose: requested, drawnPose: r.name, file: r.file,
                        frame: r.index, standing: r.name !== 'idle' && r.name !== 'wait', missing: false };
    LAST_CHAR_DRAW = { pose: r.name, file: r.file, frame: r.index };
    return r;
  } finally { FIGHT_DRAW_DEPTH--; }
}

/* ---------------- Cần / dây pixel ---------------- */
function quadPoint(p0, p1, p2, u) {
  var a = (1 - u) * (1 - u), b = 2 * (1 - u) * u, d = u * u;
  return { x: a * p0.x + b * p1.x + d * p2.x, y: a * p0.y + b * p1.y + d * p2.y };
}
function drawRod(c, grip, ctrl, tip, color) {
  var i, u, p;
  if (grip.rod_dir) {   /* v11: cán sau tay + máy câu nhỏ đúng reel, một cần duy nhất */
    var d = grip.rod_dir, sc = grip._k || 1;
    var bx = grip.x - d[0] * 34 * sc, by = grip.y - d[1] * 34 * sc;
    line(c, bx, by + 2, grip.x, grip.y + 2, '#26313d', Math.max(4, 10 * sc));
    line(c, bx, by, grip.x, grip.y, '#5a3d24', Math.max(4, 8 * sc));
    px(c, bx - 4 * sc, by - 4 * sc, Math.max(4, 8 * sc), '#2e2a26');
    if (grip.reel) {
      line(c, grip.x - d[0] * 12 * sc, grip.y - d[1] * 12 * sc, grip.reel.x, grip.reel.y, '#26313d', 4);
      pxEllipse(c, grip.reel.x, grip.reel.y, Math.max(6, 11 * sc), Math.max(6, 11 * sc), '#26313d');
      pxEllipse(c, grip.reel.x, grip.reel.y, Math.max(4, 8 * sc), Math.max(4, 8 * sc), '#7d8b96');
      pxEllipse(c, grip.reel.x, grip.reel.y, Math.max(2, 4 * sc), Math.max(2, 4 * sc), '#dcecff');
      px(c, grip.reel.x + 6 * sc, grip.reel.y + 8 * sc, 4, '#26313d');
    }
  }
  for (i = 0; i <= 30; i++) {                     /* viền tối */
    u = i / 30; p = quadPoint(grip, ctrl, tip, u);
    var w0 = Math.max(4, snap(10 * (1 - u * 0.72)));
    c.fillStyle = '#26313d'; c.fillRect(snap(p.x - w0 / 2), snap(p.y - w0 / 2) + 2, w0, w0);
  }
  for (i = 0; i <= 30; i++) {                     /* thân cần + vệt sáng trên-trái */
    u = i / 30; p = quadPoint(grip, ctrl, tip, u);
    var w = Math.max(2, snap(8 * (1 - u * 0.72)));
    c.fillStyle = color || '#96613a'; c.fillRect(snap(p.x - w / 2), snap(p.y - w / 2), w, w);
    if (w >= 4) { c.fillStyle = 'rgba(255,240,210,.85)'; c.fillRect(snap(p.x - w / 2), snap(p.y - w / 2), 2, 2); }
  }
  [0.30, 0.52, 0.72, 0.88].forEach(function (uu, j) {   /* khoen dây pixel */
    var q = quadPoint(grip, ctrl, tip, uu), r = 7 - j;
    line(c, q.x, q.y, q.x + 2, q.y + r, '#26313d', 2);
    pxEllipse(c, q.x + 2, q.y + r + 4, r * 0.72, r * 0.72, '#3a4652', true);
    px(c, q.x - 2, q.y + r, 2, '#dcecff');
  });
  px(c, tip.x - 4, tip.y - 4, 6, '#e8b73e'); px(c, tip.x - 4, tip.y - 4, 2, '#fff0c2');
}
function drawLineSeg(c, p0, p1, sag, col, w, vib, t) {
  var mid = { x: (p0.x + p1.x) / 2, y: (p0.y + p1.y) / 2 + sag }, i, pass;
  for (pass = 0; pass < 2; pass++) {
    c.fillStyle = pass ? col : 'rgba(24,48,64,.42)';
    var s = pass ? even(w) : even(w) + 2;
    var n = Math.max(12, Math.ceil(Math.hypot(p1.x - p0.x, p1.y - p0.y) / 6));
    for (i = 0; i <= n; i++) {
      var u = i / n, q = quadPoint(p0, mid, p1, u);
      var off = Math.sin(u * Math.PI) * Math.sin(t * 71 + u * 19) * vib;
      c.fillRect(snap(q.x + off * 0.5 - s / 2), snap(q.y + off + (pass ? 0 : 2) - s / 2), s, s);
    }
  }
  return mid;
}
/* V11: cần duy nhất bắt đầu đúng grip của frame, hướng đầu = rod_dir
   manifest (ctrl nằm trên hướng đó nên cán khớp hai tay), bend thật chỉ
   kéo đầu cần xuống/về phía cá. Không hình học cố định lệch tay nữa. */
function rodGeometry(grip, k, pose, bend, slack) {
  /* cast-back: hướng manifest chui hẳn sau mũ/thanh trên trong cảnh thật;
     ngả cần ra sau nhiều hơn để thấy cần sau người, tay vẫn đúng grip */
  if (grip.file === 'char-cast-back.png') grip.rod_dir = [-0.82, -0.57];
  var d = grip.rod_dir || [0.85, -0.527], b = clamp(bend || 0, 0, 1.08);
  var LEN = { idle:222, wait:222, standUp:212, sitDown:212, cast:212, hook:202,
    pullLight:214, pullHard:218, balance:216, yanked:192, danger:212,
    win:184, happy:184, snapped:196, escaped:202 };
  /* frame giơ cao: cần ngắn lại để đầu cần không chui dưới thanh địa điểm */
  var FLEN = { 'char-cast-back.png':272, 'char-cast-swing.png':162,
    'char-win-1.png':128, 'char-win-2.png':128, 'char-snapped.png':152 };
  var L = (FLEN[grip.file] || LEN[pose] || 212) * k;
  var flex = ({ pullHard:1, danger:1, yanked:0.55, pullLight:0.7, hook:0.5,
                balance:0.25, cast:0.35 })[pose];
  if (flex === undefined) flex = 0.15;
  var tip = { x: grip.x + d[0] * L + b * 26 * flex * k,
              y: grip.y + d[1] * L + b * 78 * flex * k + (slack || 0) * 14 * k };
  var ctrl = { x: grip.x + d[0] * 112 * k, y: grip.y + d[1] * 112 * k };
  return { tip: { x: snap(tip.x), y: snap(tip.y) }, ctrl: ctrl };
}
function fightRodGeometry(grip, v, k, anim) {
  var a = anim || v.anim || {};
  var g = rodGeometry(grip, k, a.pose, v.bend, a.slack);
  if (v.fightFish && a.state !== 'snapped' && a.pose !== 'win')
    g.tip.x = snap(g.tip.x + clamp((v.fightFish.x - 560) * 0.08, -12, 12));
  return g;
}
function drawFightFish(c, v) {
  var f = v.fightFish, t = v.t, waterY = f.waterY, i;
  var energy = f.struggling ? 1 : f.nearU > 0.76 && !f.outro ? 0.75 : f.outro === 'snapped' ? 0.8 : 0.32;
  if (f.y > waterY - 6) {
    for (i = 0; i < 3; i++) {
      var ph = (t * (0.9 + energy * 1.7) + i / 3) % 1;
      ripple(c, f.x, waterY + 10, 18 + ph * (52 + energy * 58), (1 - ph) * (0.35 + energy * 0.55));
    }
    for (i = 0; i < 12; i++) {
      var bp = (t * (0.55 + energy * 0.7) + hash(i * 7)) % 1;
      bubble(c, f.x + (hash(i * 13) - 0.5) * f.size * 0.9 + Math.sin(t * 6 + i) * 5,
             f.y + 16 - bp * Math.max(18, f.y - waterY + 8), 3 + hash(i) * 5);
    }
  }
  var geo = f.monsterId
    ? drawMonster(c, f.monsterId, f.x, f.y, f.size, f.dir, t,
        { rot: f.rot, alpha: f.alpha, phase: 2.2, frameMs: f.struggling ? 150 : 210, maxH: f.size * 0.72, scaleX: f.turnScale || 1 })
    : drawFish(c, f.sp, f.variant, f.x, f.y, f.size, f.dir, t,
        { rot: f.rot, alpha: f.alpha, phase: 2.2, frameMs: f.struggling ? 95 : 120,
          maxH: f.size * 0.72, scaleX: f.turnScale || 1,
          glow: f.outro === 'caught' });
  if (energy > 0.5 || f.outro === 'caught') {       /* giọt splash ô vuông */
    var baseY = f.outro === 'caught' ? Math.min(waterY + 6, f.y + 60) : waterY + 6;
    for (i = 0; i < 20; i++) {
      var dp = (t * 1.9 + hash(i * 11)) % 1;
      var dx = (hash(i * 17) - 0.5) * (f.size * 1.15 + 30) * (0.4 + dp * 0.8);
      var dy = Math.sin(dp * Math.PI) * (24 + hash(i * 3) * 52) * (0.6 + energy * 0.6) * f.amp;
      c.save(); c.globalAlpha = alphaStep((1 - dp * 0.65) * f.alpha);
      px(c, f.x + dx, baseY - dy, i % 3 ? 4 : 6, i % 3 ? '#ffffff' : '#b9ece4');
      if (i % 4 === 0) px(c, f.x + dx, baseY - dy + 8, 4, '#69c8c9');
      c.restore();
    }
  }
  return geo;
}
function drawFightLine(c, tip, v, anim, geo) {
  var f = v.fightFish, b = v.bobber, t = v.t, a = anim || v.anim || {};
  var danger = a.state === 'danger' || f.tension >= 88;
  var col = danger && !f.outro ? '#ff4b3e' : f.tension >= 72 && !f.outro ? '#ffd9c9' : '#ffffff';
  var vib = danger && !f.outro ? 1.2 : f.struggling ? 0.8 : 0.3;   /* v7: dây căng đỏ, không rung bần bật */
  var mouth = geo ? { x: geo.mouthX, y: geo.mouthY } : { x: f.mouthX, y: f.mouthY };  /* miệng manifest */
  if (f.outro === 'snapped') {
    var u = f.outroU, end = { x: tip.x + 96 - u * 34 + Math.sin(t * 17) * 8, y: tip.y + 38 + u * 74 };
    drawLineSeg(c, tip, end, 26 + u * 40, '#ffffff', 2, 2.5 * (1 - u), t);
    if (u < 0.45) for (var i = 0; i < 8; i++) {      /* tia đứt pixel */
      var an = i * 0.79 + 0.4, r1 = 16 + (0.45 - u) * 40;
      line(c, end.x + Math.cos(an) * 7, end.y + Math.sin(an) * 7,
           end.x + Math.cos(an) * r1, end.y + Math.sin(an) * r1, i % 2 ? '#ffe08a' : '#ff5a45', 4);
    }
    return;
  }
  if (f.outro === 'caught') {
    drawLineSeg(c, tip, mouth, 6, col, 2, 0.7, t);
    if (b) drawLineSeg(c, mouth, { x: b.x, y: b.y - 14 }, 12, col, 2, 0.5, t);
    return;
  }
  if (!b) { drawLineSeg(c, tip, mouth, 10, col, 2, vib, t); return; }
  var bobTop = { x: b.x + 4, y: b.y - 20 };
  var sag = f.outro === 'escaped' ? 86 : 5 + (a.slack || 0) * 78 + Math.max(0, 42 - f.tension) * 0.35;
  drawLineSeg(c, tip, bobTop, sag, col, danger ? 4 : 2, vib, t);
  if (f.outro !== 'escaped')
    drawLineSeg(c, { x: b.x + 2, y: b.y + 4 }, mouth, 4 + (a.slack || 0) * 30, col, 2, vib * 0.7, t);
  if (danger && !f.outro) {
    pxEllipse(c, tip.x, tip.y, 14 + Math.sin(t * 14) * 4, 14 + Math.sin(t * 14) * 4, 'rgba(255,70,55,.92)', true);
    icon(c, 'warning', tip.x + 6, tip.y - 44, 52, { shadow: true });
  }
}
function drawBobberSprite(c, v, waterY) {
  var b2 = v.bobber, t = v.t;
  if (b2.ripple) for (var r3 = 0; r3 < 3; r3++) {
    var ph = (t * (b2.bite ? 2.6 : 0.8) + r3 / 3) % 1;
    ripple(c, b2.x, waterY + 9, 12 + ph * (b2.bite ? 68 : 42), (1 - ph) * 0.85);
    ripple(c, b2.x, waterY + 12, 8 + ph * (b2.bite ? 50 : 30), (1 - ph) * 0.4, '#9fe2f2');
  }
  /* V14: dây chìm + mồi thật dưới phao (đúng độ sâu bóng cá/thủy quái
     tới cắn), hết cảnh cá cắn vào khoảng không dưới phao. */
  if (b2.ripple && !v.fightFish) {
    line(c, b2.x, Math.max(b2.y + 12, waterY + 8), b2.x, waterY + 54,
         'rgba(230,245,250,.55)', 2);
    px(c, b2.x - 3, waterY + 52, 6, '#d8c9a8');
    px(c, b2.x - 5, waterY + 58, 10, '#b9782c');
    px(c, b2.x + 3, waterY + 62, 4, '#8a5a35');
  }
  var tilt = v.fightFish ? Math.sin(t * 9) * 0.12 + (v.fightFish.struggling ? 0.2 : 0.05)
                         : Math.sin(t * 3) * 0.08;
  drawImg(c, 'v13/floats/' + (v.bobberId || COSMETICS_NOW.bobber || 'phao-go'), b2.x, b2.y - 4, 46, 54, { rot: tilt });
}

/* ---------------- Cảnh câu ---------------- */
function sceneTint(c, v, waterY) {
  /* overlay màu PHẲNG alpha theo dải — pixel nền vẫn cứng, không mờ */
  var X = v.x, Y = v.y, W = v.w, H = v.h, env = v.env, moon = v.loc.kind === 'moon';
  if (v.loc.kind === 'cave') {
    /* Trong hang không nắng/trăng: ngày gần nguyên tranh (hốc sáng dịu đã
       vẽ sẵn), đêm chỉ tối rất nhẹ, mưa ngoài núi thì ám lạnh + nước sâu
       hơn một nấc. Người/mèo/phao vẽ sau tint nên vẫn rõ. */
    if (env.night) bands(c, X, Y, W, H, ['rgba(6,18,34,.16)', 'rgba(6,18,34,.10)']);
    else if (env.dusk) bands(c, X, Y, W, H, ['rgba(20,30,58,.08)', 'rgba(20,30,58,.04)']);
    if (env.weather === 'mua') {
      bands(c, X, Y, W, H, ['rgba(24,62,78,.12)', 'rgba(24,62,78,.06)']);
      bands(c, X, waterY, W, Y + H - waterY, ['rgba(10,70,84,.14)', 'rgba(8,44,62,.18)']);
    }
    return;
  }
  if (env.dusk && !moon) {
    /* hoàng hôn theo bậc palette: tím trên -> hồng -> cam chân trời, nước sâu dần */
    bands(c, X, Y, W, waterY - Y,
      ['rgba(62,52,134,.38)', 'rgba(104,66,148,.30)', 'rgba(182,92,122,.26)', 'rgba(255,135,70,.28)']);
    bands(c, X, waterY, W, Y + H - waterY,
      ['rgba(66,58,122,.18)', 'rgba(35,45,105,.26)', 'rgba(16,30,80,.34)']);
    var sx = X + W * 0.80;                            /* mặt trời pixel + vệt phản chiếu ô vuông */
    ditherEllipse(c, sx, waterY - 58, 44, 44, 'rgba(255,170,90,.65)', 1);
    ditherEllipse(c, sx, waterY - 58, 34, 34, 'rgba(255,180,100,.70)', 2);
    pxEllipse(c, sx, waterY - 58, 24, 24, '#ffc46b');
    pxEllipse(c, sx, waterY - 58, 16, 16, '#ffe08a');
  } else if (env.night && !moon) {
    bands(c, X, Y, W, waterY - Y,
      ['rgba(8,16,62,.58)', 'rgba(16,25,72,.50)', 'rgba(26,36,86,.42)']);
    bands(c, X, waterY, W, Y + H - waterY,
      ['rgba(10,24,68,.36)', 'rgba(5,18,55,.46)', 'rgba(3,12,42,.54)']);
    var mx = X + W * 0.84, my = Y + H * 0.15, mr = env.event === 'trangtron' ? 40 : 28;
    ditherEllipse(c, mx, my, mr + 18, mr + 18, 'rgba(200,205,255,.45)', 1);
    ditherEllipse(c, mx, my, mr + 8, mr + 8, 'rgba(210,218,255,.50)', 2);
    pxEllipse(c, mx, my, mr, mr, '#f4f1e2');
    [[-0.3,-0.2,0.16],[0.25,0.1,0.12],[0.05,0.42,0.09]].forEach(function (p) {
      pxEllipse(c, mx + p[0] * mr, my + p[1] * mr, p[2] * mr, p[2] * mr, '#d8d2ba');
    });
  }
  if (env.weather === 'mua')
    bands(c, X, Y, W, H, env.night ? ['rgba(35,55,85,.24)', 'rgba(35,55,85,.16)']
                                   : ['rgba(74,100,128,.28)', 'rgba(80,105,130,.18)']);
  else if (env.weather === 'may') bands(c, X, Y, W, H, ['rgba(150,175,195,.16)', 'rgba(150,175,195,.08)']);
}
function drawDockAndActors(c, v, waterY) {
  var X = v.x, t = v.t, corner = v.corner || [], env = v.env;
  var k = clamp(v.h / 824, 0.62, 1.08);
  var floor = snap(waterY - 16 * k), i;
  function has(id) { return corner.indexOf(id) >= 0; }
  var standAnim = v.anim || (v.phase === 'bite' || v.phase === 'fight' || v.phase === 'outro'
    ? { pose: v.phase === 'fight' ? 'pullLight' : v.phase === 'outro' ? 'balance' : 'hook',
        state: v.phase, stateT: v.phaseT === undefined ? 0.2 : v.phaseT, cranking: false, slack: 0,
        offsetX: 0, offsetY: 0 }   /* v7: cá cắn đứng yên giật cần, không rung */
    : null);
  var seated = !standAnim && (v.pose === 'idle' || !v.pose);
  c.save();
  if (v.anim && v.anim.shake) c.translate(snap(v.anim.shake.x), snap(v.anim.shake.y));
  if (has('cay') && v.loc.kind !== 'cave') {
    drawAnchored(c, 'corner-cay', X + 62, floor + 4, 322 * k, 0.62, 1.0);
    for (i = 0; i < 14; i++) {                        /* cánh hoa ô vuông */
      var pp = (t * 0.10 + hash(i * 7)) % 1;
      px(c, X + 30 + pp * 300 + Math.sin(t * 2 + i) * 18, floor - 280 * k + pp * 285 * k,
         i % 2 ? 6 : 8, i % 3 ? '#ffb7cd' : '#e88ca0');
    }
  }
  if (has('leu')) drawAnchored(c, 'corner-leu', X + 82, floor + 2, 132 * k, 0.5, 1.0);
  if (has('o') && v.loc.kind !== 'cave') drawAnchored(c, 'corner-o', X + 236, floor, 318 * k, 0.78, 1.0);
  var dock = v6img('dock');
  if (dock) {
    c.fillStyle = 'rgba(35,64,76,.30)';              /* phản chiếu cọc: vạch pixel */
    [36, 138, 252, 372].forEach(function (pxx, j) {
      for (var q = 0; q < 6; q++)
        c.fillRect(snap(X + pxx + Math.sin(t * 2.4 + q + j) * 5), snap(waterY + 26 + q * 16), 14 - q * 2, 4);
    });
    /* env dock 215x35 native -> 430x70, mặt ván floor_y 8 native = 16 logic */
    drawSpriteAt(c, dock, X - 12, floor - 16 * k, 430 * (0.72 + 0.28 * k), 70 * k);
  }
  if (has('tham')) drawAnchored(c, 'corner-tham', X + 104, floor + 10, 68 * k, 0.5, 1.0);
  /* ghế trang trí chỉ hiện khi nhân vật ĐỨNG — ngồi câu đã có ghế riêng, không 2 ghế */
  /* v11: ghế câu riêng luôn hiện đúng chỗ — không vẽ corner-ghe nữa, tránh hai ghế */
  drawAnchored(c, 'prop-basket', X + 198, floor + 6, 52 * k, 0.5, 1.0);
  if (has('den')) {
    var lr = drawAnchored(c, 'corner-den', X + 400, floor + 2, 196 * k, 0.12, 1.0);
    if (lr) {
      var lx = lr.x + lr.w * 0.66, ly = lr.y + lr.h * 0.34;
      var warm = env.night || v.loc.kind === 'moon' || v.loc.kind === 'cave' ? 0.30 : env.dusk ? 0.20 : 0.10;
      ditherEllipse(c, lx, ly, 66 * k, 66 * k, 'rgba(255,200,110,' + (warm + 0.25) + ')', 1);
      ditherEllipse(c, lx, ly, 38 * k, 38 * k, 'rgba(255,220,150,' + (warm + 0.30) + ')', 2);
      if (env.night || v.loc.kind === 'moon' || v.loc.kind === 'cave') {
        c.fillStyle = 'rgba(255,190,100,.38)';
        for (i = 0; i < 8; i++) {
          var rw = snap(14 + i * 7 + Math.sin(t * 3 + i * 2) * 8);
          c.fillRect(snap(lx - rw / 2 + Math.sin(t * 2.2 + i) * 7), snap(waterY + 14 + i * 16), rw, 4);
        }
      }
    }
  }
  /* Góc chill v8 (đợt 7, cỡ manifest): bếp trà 84k ở đầu cầu lớp trước
     thảm/lều nhưng TRƯỚC mèo (mèo 110 và cần thủ 258 không bị che), đài
     gỗ 104k gồm ăng-ten ở cuối cầu trước cột đèn, xô cá nhích về phía
     cần thủ khi có đài. Cả hai sprite đứng yên hẳn; chỉ 3 ô hơi trà bay
     chậm 3 giây một vòng. */
  if (has('beptra')) {
    drawAnchored(c, 'v8/props/corner-tea-stove', X + 50, floor + 12, 84 * k, 0.5, 1.0);
    for (i = 0; i < 3; i++) {
      var sp2 = (t / 3 + i / 3) % 1;
      c.save(); c.globalAlpha = alphaStep(0.75 - sp2 * 0.5);
      px(c, X + 48 + Math.sin(sp2 * 5 + i * 2) * 6, floor + 8 - 84 * k - sp2 * 22 * k, 4, '#ffffff');
      c.restore();
    }
  }
  if (has('daigo')) drawAnchored(c, 'v8/props/corner-radio', X + 386, floor + 10, 104 * k, 0.5, 1.0);
  /* V13 QA cuối — khách ghé cầu là người TOÀN THÂN đứng đầu cầu, cỡ
     0.98 (sprite 282, người lớn cao ~252-264 logic, ngang cần thủ
     ngồi 260; bản 0.66 cũ chỉ ló đầu/thân trên sau Mochi). Tâm x đo
     alpha từng sprite 148x160 sao cho mép mực trái ~6, không cắt mép
     kể cả nón lá/túi cá/lưới; số thứ hai là đỉnh mực native để bong
     bóng/nút chạm bám đúng đầu (Bé Na thấp hơn hẳn). Có khách thì
     Mochi nhích sang X+148 nhường đầu cầu (vẫn vẽ sau người, thấy
     trọn), hộp quà dời cuối cầu trong app.js; không khách mọi vị
     trí v12 giữ nguyên. Vẽ khách trước cần thủ/mèo/cần nên cần và
     dây phía phải không bị che; giữ nguyên chỗ cả lúc fight. */
  var NPC_DOCK = { 'anh-tu':[94,10], 'ba-ngoai':[66,14], 'be-sen':[77,44],
    'chi-may':[80,14], 'chu-ut':[84,10], 'co-hai':[112,9],
    'ong-ba':[110,6], 'ong-hai':[124,20] };
  var npcSpot = v.npc ? (NPC_DOCK[v.npc.id] || [88,10]) : null;
  v._npcPos = v.npc ? drawNPC(c, v.npc.id, X + (v.npc.x || npcSpot[0]), floor - 2, k * 0.98) : null;
  if (v._npcPos) v._npcPos.headY = v._npcPos.y + v._npcPos.h * npcSpot[1] / 160;
  var catX = X + (v.npc ? 148 : 110);
  var pose = v.pose || 'idle', grip, tip, ctrl, rodDrawn = false;
  var move = !standAnim && v.charMove ? v.charMove : null;
  var charPose = standAnim ? standAnim.pose
    : move ? (move.age < 0 ? (move.holdPose || 'win') : move.kind)
    : pose === 'cast' ? 'cast' : pose === 'happy' ? 'happy' : 'idle';
  function computeRod(g) {
    g._k = k;
    var fg = standAnim ? fightRodGeometry(g, v, k, standAnim)
                       : rodGeometry(g, k, charPose, v.bend || 0, 0);
    tip = fg.tip; ctrl = fg.ctrl;
  }
  function beforeChar(g) {   /* cast-back: cần sau người */
    if (g.rod_behind) { computeRod(g); drawRod(c, g, ctrl, tip, v.rodColor); rodDrawn = true; }
  }
  if (standAnim) grip = drawFightCharacter(c, X + 258, floor + 2, k, t, standAnim, beforeChar);
  else if (move && move.age >= 0)
    grip = drawCharacter(c, X + 258, floor + 2, k, t, move.kind,
                         { elapsed: move.age, noRod: true, before: beforeChar });
  else if (move)
    grip = drawCharacter(c, X + 258, floor + 2, k, t, move.holdPose || 'win',
                         { elapsed: 0.5, noRod: true, before: beforeChar });
  else if (pose === 'cast') {
    /* power: giữ cast-back; casting: back ngắn -> swing -> release theo castU */
    var el = v.phase === 'casting'
      ? ((v.castU || 0) < 0.14 ? 0.20 : (v.castU || 0) < 0.30 ? 0.47 : 0.60)
      : 0.20;
    grip = drawCharacter(c, X + 258, floor + 2, k, t, 'cast',
                         { elapsed: el, noRod: true, before: beforeChar });
  } else if (pose === 'happy')
    grip = drawCharacter(c, X + 258, floor + 2, k, t, 'happy', { noRod: true, before: beforeChar });
  else grip = drawCharacter(c, X + 258, floor + 2, k, t, 'idle', { noRod: true, before: beforeChar });
  /* v12: Mochi dời hẳn sang trái ghế (X+110, đo alpha: ngồi 71..181,
     ghế bắt đầu 182) và vẽ SAU nhân vật nhưng TRƯỚC xô/cần/dây — thấy
     trọn mèo, không còn bị ghế/người che như ảnh máy thật v11. */
  drawCatState(c, catX, floor + 2, k, t, v.catState, v.catHappy,
               standAnim ? standAnim.stateT : v.phaseT);
  drawAnchored(c, 'prop-bucket', X + (has('daigo') ? 322 : 382), floor + 8, 64 * k, 0.5, 1.0);
  if (!rodDrawn) { computeRod(grip); drawRod(c, grip, ctrl, tip, v.rodColor); }
  v._rodTip = tip; v._grip = grip;
  v._catPos = { x: catX, y: floor - 58 * k };
  v._dockY = floor;
  if (v.fightFish) {
    var geo = drawFightFish(c, v);
    drawFightLine(c, tip, v, standAnim, geo);
    if (v.bobber) drawBobberSprite(c, v, waterY);
  } else if (v.bobber) {
    drawLineSeg(c, tip, { x: v.bobber.x + 4, y: v.bobber.y - 20 },
                standAnim ? 8 : 52, '#ffffff', 2, 0.3, t);
    drawBobberSprite(c, v, waterY);
  }
  c.restore();
}

/* Ánh sáng dưới nước + chiều sâu (v8): tia nắng dither xiên, caustic đáy,
   tối dần ở đáy — tất cả ô 2px, vẽ TRƯỚC cá nên cá vẫn nổi rõ. */
function underwaterLight(c, v, waterY) {
  var X = v.x, Y = v.y, W = v.w, H = v.h, env = v.env, t = v.t, i, j;
  var moon = v.loc.kind === 'moon', cave = v.loc.kind === 'cave', depth = Y + H - waterY;
  if (cave) {
    /* ánh tinh thể ngọc rất nhạt từ hai vách, không tia nắng/caustic vàng */
    for (i = 0; i < 3; i++) {
      var crx = X + W * (0.18 + i * 0.34) + Math.sin(t * 0.3 + i * 2.1) * 6;
      for (j = 0; j < 7; j++)
        dither(c, crx - j * 6, waterY + 10 + j * depth / 7, 26 - j * 2, depth / 7 + 2,
               'rgba(89,230,210,.14)', 1);
    }
    c.fillStyle = 'rgba(143,240,220,.28)';
    for (i = 0; i < 16; i++)
      c.fillRect(snap(X + hash(i * 19) * W), snap(Y + H - 18 - hash(i * 7) * 58), snap(10 + hash(i * 3) * 20), 2);
  } else if (env.weather !== 'mua' && !env.night) {
    var rayCol = moon ? 'rgba(200,220,255,.30)' : env.dusk ? 'rgba(255,190,120,.24)' : 'rgba(255,244,196,.26)';
    for (i = 0; i < 4; i++) {
      var rx = X + W * (0.34 + i * 0.18) + Math.sin(t * 0.35 + i * 2.1) * 10;
      for (j = 0; j < 9; j++)
        dither(c, rx - j * 12, waterY + 6 + j * depth / 9, 34 - j * 2, depth / 9 + 2, rayCol, 1);
    }
  }
  if (!cave && !env.night && env.weather !== 'mua') {          /* caustic: vệt sáng gãy khúc gần đáy */
    c.fillStyle = moon ? 'rgba(190,215,255,.35)' : 'rgba(255,240,190,.38)';
    for (i = 0; i < 16; i++) {
      var cx2 = X + ((hash(i * 19) * W + Math.sin(t * 0.9 + i) * 14 + W) % W);
      var cy2 = Y + H - 16 - hash(i * 7) * 72;
      c.fillRect(snap(cx2), snap(cy2), snap(12 + hash(i * 3) * 26), 2);
      c.fillRect(snap(cx2 + 8), snap(cy2) + 4, snap(8 + hash(i) * 16), 2);
    }
  }
  dither(c, X, Y + H - 30, W, 18, 'rgba(5,26,40,.40)', 1);   /* đáy sâu dần, không vệt mờ */
  dither(c, X, Y + H - 12, W, 12, 'rgba(5,26,40,.45)', 2);
}
function surfacePolish(c, v, waterY) {
  var X = v.x, W = v.w, env = v.env, t = v.t, i;
  /* bọt mặt nước chạy chậm: vạch trắng 2px so le, cảnh có nhịp mà người/mèo yên */
  for (i = 0; i < 16; i++) {
    var fx = X + ((hash(i * 23) * W + t * (7 + hash(i) * 9)) % W);
    c.fillStyle = i % 3 ? 'rgba(255,255,255,.75)' : 'rgba(185,236,228,.80)';
    c.fillRect(snap(fx), snap(waterY) + 2, snap(10 + hash(i * 5) * 30), 2);
    if (i % 2) c.fillRect(snap(fx + 16), snap(waterY) + 8, snap(8 + hash(i) * 18), 2);
  }
  if (!env.night && !env.dusk && env.weather !== 'mua' && v.loc.kind !== 'moon' && v.loc.kind !== 'cave')
    for (i = 0; i < 12; i++) {                        /* nắng nhảy trên mặt nước */
      var tw = Math.abs(Math.sin(t * 3.2 + i * 2.4));
      if (tw < 0.45) continue;
      sparkle(c, X + W * 0.42 + hash(i * 31) * W * 0.54, waterY + 12 + hash(i * 13) * 64,
              tw > 0.8 ? 8 : 6, i % 3 ? '#ffffff' : '#ffe08a');
    }
}
function skyBirds(c, v, waterY) {
  var X = v.x, Y = v.y, W = v.w, t = v.t, i;
  if (v.env.night || v.env.weather === 'mua' || v.loc.kind === 'moon' || v.loc.kind === 'cave') return;
  for (i = 0; i < 3; i++) {                           /* chim xa: 5 ô pixel, vỗ cánh 2 nhịp */
    var bx = X + (((t * (9 + i * 3) + hash(i * 41) * (W + 160)) % (W + 160)) - 80);
    var by = Y + 44 + i * 30 + Math.sin(t * 0.8 + i * 2.4) * 8;
    var up = Math.floor(t * 3 + i * 1.7) % 2, col = 'rgba(28,48,66,.80)';
    line(c, bx - 16, by + (up ? -8 : 6), bx - 2, by + 2, col, 4);
    line(c, bx + 2, by + 2, bx + 16, by + (up ? -8 : 6), col, 4);
    px(c, bx - 2, by, 6, col);
  }
}
/* V14 thủy quái sống trong hồ: sprite v13 nguyên bản, tầng sâu phủ
   thêm bóng tối của chính nó (sâu thì tối hơn, ngoi lên cắn thì rõ
   dần), bọt ở đầu và vòng sóng mặt nước khi đã lên nông. Bơi rảnh vẽ
   SAU cá nền (nó ở tầng sâu), đang tới phao/cắn vẽ trước cá nền. */
function drawPondMonster(c, v, waterY) {
  var m = v.pondMonster; if (!m) return;
  var t = v.t, i;
  drawMonster(c, m.id, m.x, m.y, m.size, m.dir, t,
    { frameMs: m.mode === 'approach' ? 150 : 210, rot: m.rot || 0 });
  c.save(); c.globalAlpha = alphaStep(m.dark === undefined ? 0.25 : m.dark);
  drawMonster(c, m.id, m.x, m.y, m.size, m.dir, t,
    { frameMs: m.mode === 'approach' ? 150 : 210, rot: m.rot || 0,
      silhouette: true, noShadow: true });
  c.restore();
  for (i = 0; i < 7; i++) {
    var rise = (t * (30 + hash(i) * 22) + i * 27) % 96;
    bubble(c, m.x + m.dir * m.size * 0.40 + Math.sin(t * 2.4 + i * 2) * 9 + (hash(i * 7) - 0.5) * 34,
           m.y - 14 - rise, 3 + hash(i * 3) * 5);
  }
  if (m.y < 730) for (i = 0; i < 3; i++) {
    var mp = (t * (m.mode === 'bite' ? 1.5 : 0.7) + i / 3) % 1;
    ripple(c, m.x + m.dir * m.size * 0.34, waterY + 10,
           34 + mp * (m.mode === 'bite' ? 130 : 92), (1 - mp) * 0.85);
  }
}
var LAST_SCENE_IMG = null;
function drawScene(c, v) {
  var X = v.x, Y = v.y, W = v.w, H = v.h, loc = v.loc, env = v.env, t = v.t, i;
  var waterY = snap(Y + H * 214 / 412);                     /* mặt nước y native 214/412 */
  X = snap(X); Y = snap(Y); W = snap(W); H = snap(H);
  c.save(); c.beginPath(); c.rect(X, Y, W, H); c.clip();
  var img = asset(loc.id);
  if (img) LAST_SCENE_IMG = img;
  else if (LAST_SCENE_IMG) img = LAST_SCENE_IMG;   /* v24: giữ nền cảnh cũ tới khi nền mới sẵn, không chớp phẳng/xám */
  if (img) {
    /* nền + tint giờ/thời tiết là TĨNH trong một buổi: một lớp cache
       thay nền phủ màn + các dải trong suốt phủ màn mỗi khung. Mọi
       hoạt ảnh (tia nước, cá, bọt, sóng, mưa) vẫn vẽ sống bên trên. */
    blitLayer(c, cachedLayer(
      'scene|' + loc.id + '|' + X + '|' + Y + '|' + W + '|' + H + '|' +
        (env.night ? 1 : 0) + (env.dusk ? 1 : 0) + '|' + (env.weather || '') +
        '|' + (env.event || ''),
      W, H, function (g) {
        g.translate(-X, -Y);
        if (W === 720 && H === 824) drawSpriteAt(g, img, X, Y, 720, 824);
        else drawCover(g, img, X, Y, W, H, 0.52);
        sceneTint(g, v, waterY);
      }), X, Y);
  } else {
    c.fillStyle = '#176276'; c.fillRect(X, Y, W, H);   /* đang tải: màu phẳng, không tranh prototype */
    sceneTint(c, v, waterY);
  }
  underwaterLight(c, v, waterY);
  skyBirds(c, v, waterY);
  if (loc.kind !== 'cave' && (env.night || loc.kind === 'moon') && env.weather !== 'mua') {
    for (i = 0; i < 30; i++) {                        /* sao ô vuông */
      c.globalAlpha = alphaStep(0.3 + Math.abs(Math.sin(t * 2 + i * 1.7)) * 0.7);
      if (i % 7 === 0) sparkle(c, X + hash(i * 3.1) * W, Y + hash(i * 7.7) * H * 0.34, 7, '#ffffff');
      else px(c, X + hash(i * 3.1) * W, Y + hash(i * 7.7) * H * 0.34, i % 3 ? 2 : 4, '#ffffff');
    }
    c.globalAlpha = 1;
  }
  if (v.pondMonster && v.pondMonster.deep) drawPondMonster(c, v, waterY);
  if (v.ambient) v.ambient.forEach(function (a) {
    drawFish(c, a.sp, '', a.x, a.y, a.size, a.dir, t,
      { phase: a.phase, frameMs: 170, alpha: env.night && loc.kind !== 'moon' && loc.kind !== 'cave' ? 0.88 : 1 });
  });
  for (i = 0; i < 10; i++) {                          /* bọt pixel */
    var speed = 20 + hash(i * 3) * 34;
    bubble(c, X + hash(i * 17) * W + Math.sin(t * 2 + i) * 7,
           Y + H - ((t * speed + hash(i * 9) * H) % (H * 0.44)), 3 + hash(i) * 5);
  }
  /* sóng code tiết chế: vạch pixel ngắn DƯỚI mặt nước nền, không đè dải y214 */
  for (i = 0; i < 14; i++) {
    var wx = X + ((hash(i * 23) * W + t * (10 + hash(i) * 16)) % W);
    var wy = waterY + 18 + hash(i * 7) * 110, wl = snap(16 + hash(i * 3) * 42);
    c.globalAlpha = alphaStep(0.16 + Math.abs(Math.sin(t * 1.9 + i * 2.1)) * 0.5);
    c.fillStyle = '#ffffff'; c.fillRect(snap(wx), snap(wy), wl, 4);
    c.fillRect(snap(wx + wl * 0.3), snap(wy) + 6, snap(wl * 0.4), 2);
  }
  c.globalAlpha = 1;
  var reflX = X + W * (loc.kind === 'moon' ? 0.84 : env.night ? 0.84 : 0.80);
  if (loc.kind !== 'cave' && (env.night || env.dusk || loc.kind === 'moon')) {
    c.fillStyle = env.dusk && loc.kind !== 'moon' ? 'rgba(255,175,95,.50)' : 'rgba(225,235,255,.30)';
    for (i = 0; i < 11; i++) {
      var rw2 = snap(12 + i * 6 + Math.sin(t * 3 + i * 2) * 10);
      c.fillRect(snap(reflX - rw2 / 2 + Math.sin(t * 2.2 + i) * 9), snap(waterY + 14 + i * 16), rw2, 4);
    }
  }
  if (loc.kind !== 'cave' && (env.night || loc.kind === 'moon')) {
    for (i = 0; i < 12; i++) {                        /* đom đóm ô vuông 2 lớp */
      var fx = X + hash(i * 29) * W + Math.sin(t * 0.8 + i * 3) * 36;
      var fy = waterY - 20 - hash(i * 11) * H * 0.26 + Math.cos(t * 1.1 + i) * 17;
      c.globalAlpha = alphaStep(0.25 + Math.abs(Math.sin(t * 2.4 + i * 2.7)) * 0.75);
      px(c, fx - 6, fy - 6, 12, 'rgba(255,240,150,.30)'); px(c, fx - 2, fy - 2, 6, '#fff0a0');
    }
  }
  c.globalAlpha = 1;
  if (v.pondMonster && !v.pondMonster.deep) drawPondMonster(c, v, waterY);
  surfacePolish(c, v, waterY);
  if (v.hotspot) {   /* ổ cá: vòng sóng + bọt thật tại tọa độ logic */
    var hs = v.hotspot;
    for (i = 0; i < 3; i++) {
      var hp = (t * 0.55 + i / 3) % 1;
      ripple(c, hs.x, hs.y, 22 + hp * 66, (1 - hp) * 1, hs.hit ? '#ffe08a' : '#d9fff4');
      ripple(c, hs.x, hs.y, 16 + hp * 66, (1 - hp) * 0.8, '#ffe08a');
    }
    for (i = 0; i < 10; i++) {
      var hb = (t * (0.35 + hash(i) * 0.25) + hash(i * 7)) % 1;
      bubble(c, hs.x + (hash(i * 13) - 0.5) * 92 + Math.sin(t * 3 + i) * 4,
             hs.y + 54 - hb * 58, 3 + hash(i) * 5);
    }
  }
  if (v.castShadow) {   /* bóng đúng kết quả đã chốt lúc phao rơi */
    var sh3 = v.castShadow;
    c.save(); c.globalAlpha = alphaStep(sh3.alpha === undefined ? 0.62 : sh3.alpha);
    if (sh3.kind === 'monster') {
      drawMonster(c, sh3.monsterId, sh3.x, sh3.y, sh3.size, sh3.dir, t,
        { silhouette:true, noShadow:true, frameMs:220, maxH:sh3.size * 0.72 });
      for (i = 0; i < 3; i++) {
        var mp = (t * 0.7 + i / 3) % 1;
        ripple(c, sh3.x, waterY + 10, 50 + mp * 150, (1 - mp) * 0.8);
      }
    } else if (sh3.kind === 'fish' && sh3.sp)
      drawFish(c, sh3.sp, sh3.variant || '', sh3.x, sh3.y, sh3.size, sh3.dir, t,
        { silhouette:'#0b2c3d', noShadow:true, maxH:sh3.size * 0.72, frameMs:180 });
    else if (sh3.item)
      drawImg(c, sh3.item, sh3.x, sh3.y, sh3.size, sh3.size, { alpha:0.62 });
    c.restore();
    if (sh3.kind === 'treasure' && Math.floor(t * 2) % 2 === 0)
      sparkle(c, sh3.x + 22, sh3.y - 24, 8, '#ffe08a');
  }
  if (!v.hideActors) drawDockAndActors(c, v, waterY);
  if (env.weather === 'mua' && loc.kind === 'cave') {
    /* Mưa ngoài núi, nước dâng: không mưa xiên trong hang — giọt thấm
       rơi thẳng từ vài đầu thạch nhũ cố định + vòng sóng đúng chỗ giọt
       chạm nước, dày hơn khi Mưa Cá (cá quẫy vẫn giữ). */
    var dripX = [0.14, 0.30, 0.47, 0.63, 0.79, 0.92];
    dripX.forEach(function (u, di) {
      var dx = X + W * u, top = Y + H * (0.10 + (di % 3) * 0.045);
      var n = env.event === 'muaca' ? 3 : 2, k2;
      for (k2 = 0; k2 < n; k2++) {
        var ph2 = (t * (0.55 + di * 0.07) + k2 / n + hash(di * 13)) % 1;
        if (ph2 < 0.82) {
          var dy2 = top + (waterY - top) * ph2 / 0.82;
          c.fillStyle = '#bff2e8'; c.fillRect(snap(dx) - 2, snap(dy2), 4, 10);
          c.fillStyle = '#ffffff'; c.fillRect(snap(dx) - 2, snap(dy2) + 6, 4, 4);
        } else ripple(c, dx, waterY + 12, 8 + (ph2 - 0.82) / 0.18 * 34, 0.8, '#9fe8dc');
      }
      ripple(c, dx, waterY + 12, 14 + ((t * 0.6 + di * 0.23) % 1) * 26, 0.45, '#9fe8dc');
    });
    if (env.event === 'muaca') for (i = 0; i < 6; i++) {
      var jp2 = (t * 0.55 + i * 0.18) % 1;
      if (jp2 < 0.55 && v.ambient && v.ambient[i]) {
        var jx2 = X + W * (0.62 + hash(i * 41 + Math.floor(t * 0.55 + i * 0.18)) * 0.32);
        drawFish(c, v.ambient[i].sp, '', jx2, waterY - Math.sin(jp2 / 0.55 * Math.PI) * 92, 72,
                 i % 2 ? 1 : -1, t, { rot: (jp2 / 0.55 - 0.5) * 1.4 * (i % 2 ? 1 : -1), phase: i, frameMs: 100 });
      }
    }
  } else if (env.weather === 'mua') {
    for (i = 0; i < 64; i++) {                       /* mưa: vạch pixel xiên cứng */
      var rxx = X + ((hash(i * 31) * (W + 170) + t * 145) % (W + 170)) - 85;
      var ryy = Y + ((hash(i * 13) * H * 0.62 + t * 680) % (H * 0.62));
      line(c, rxx, ryy, rxx - 8, ryy + 24, i % 4 ? 'rgba(215,240,255,.70)' : '#ffffff', 2);
    }
    for (i = 0; i < 16; i++) {
      var phase = (t * 1.5 + hash(i * 7)) % 1;
      ripple(c, X + hash(i * 37) * W, waterY + 12 + hash(i * 5) * 90, 8 + phase * 30, (1 - phase) * 0.55);
    }
    if (env.event === 'muaca') for (i = 0; i < 6; i++) {
      var jp = (t * 0.55 + i * 0.18) % 1;
      if (jp < 0.55 && v.ambient && v.ambient[i]) {
        var jx = X + W * (0.62 + hash(i * 41 + Math.floor(t * 0.55 + i * 0.18)) * 0.32);   /* chỉ vùng nước trống, không nhảy lên cầu */
        drawFish(c, v.ambient[i].sp, '', jx, waterY - Math.sin(jp / 0.55 * Math.PI) * 92, 72,
                 i % 2 ? 1 : -1, t, { rot: (jp / 0.55 - 0.5) * 1.4 * (i % 2 ? 1 : -1), phase: i, frameMs: 100 });
      }
    }
  }
  c.restore();
  return { waterY: waterY };
}

/* ---------------- Bể cá ---------------- */
/* Decor lớn v8 (đợt 7): u/h là tọa độ + cao MANIFEST assets-v8 đã soi
   trên nền bể thật 676x452 (làng: guồng .17/180, cổng .50/172, nhà sàn
   .83/152; biển: neo .29/140, thúng .61/132, hải đăng .87/200), w là bề
   ngang thật sau snap của drawAnchored ở cao đó. Logic chỉ bày tối đa 3
   món lớn (displayedDecor); tổ hợp nào tọa độ manifest không chồng xấu
   (kể cả hai bộ nguyên và món đơn) thì giữ nguyên manifest, tổ hợp trộn
   bị chồng (guồng+neo, cổng+thúng, nhà sàn+hải đăng...) mới chia 3 ô
   trái/giữa/phải, chọn cách chia gần chỗ manifest nhất và phạt nặng
   phần bbox chồng nhau. Neo ở ô trái vẫn >= .27 vì lũa tối trong nền
   nuốt thân neo dưới .25 (manifest đã thử). */
var TANK_LARGE = {
  guong:    { art: 'v8/props/tank-waterwheel', u: 0.17, h: 180, w: 154, slots: [0.17, 0.48, 0.82] },
  conglang: { art: 'v8/props/tank-village-gate', u: 0.50, h: 172, w: 180, slots: [0.20, 0.51, 0.81] },
  nhasan:   { art: 'v8/props/tank-stilt-house', u: 0.83, h: 152, w: 166, slots: [0.20, 0.51, 0.83] },
  neo:      { art: 'v8/props/tank-anchor', u: 0.29, h: 140, w: 146, slots: [0.27, 0.50, 0.81] },
  thung:    { art: 'v8/props/tank-basket-boat', u: 0.61, h: 132, w: 162, slots: [0.21, 0.53, 0.81] },
  haidang:  { art: 'v8/props/tank-lighthouse', u: 0.87, h: 200, w: 136, slots: [0.16, 0.50, 0.87] },
  'tinh-the-mach': { art: 'v16/tank/tinh-the-mach', u: 0.18, h: 172, w: 168, slots: [0.18, 0.50, 0.82] },
  'nam-den': { art: 'v16/tank/nam-den', u: 0.50, h: 152, w: 160, slots: [0.18, 0.50, 0.82] },
  'thach-nhu': { art: 'v16/tank/thach-nhu', u: 0.82, h: 208, w: 152, slots: [0.18, 0.50, 0.82] }
};
function tankLargeLayout(decor, X, W) {
  var ids = [], seen = {};
  (decor || []).forEach(function (id) {
    if (TANK_LARGE[id] && !seen[id] && ids.length < 3) { seen[id] = 1; ids.push(id); }
  });
  function place(us) {
    return ids.map(function (id, i) {
      var d = TANK_LARGE[id];
      return { id: id, art: d.art, x: snap(X + W * us[i]), h: d.h, w: d.w };
    });
  }
  function overlap(lay) {
    var n = 0, i, j;
    for (i = 0; i < lay.length; i++) for (j = i + 1; j < lay.length; j++)
      n += Math.max(0, Math.min(lay[i].x + lay[i].w / 2, lay[j].x + lay[j].w / 2) -
                       Math.max(lay[i].x - lay[i].w / 2, lay[j].x - lay[j].w / 2));
    return n;
  }
  var home = place(ids.map(function (id) { return TANK_LARGE[id].u; }));
  if (overlap(home) <= 20) return home.sort(function (a, b) { return a.x - b.x; });
  var best = null, bestCost = 1e9;
  (function pick(i, used, us) {          /* mọi cách gán ô phân biệt, <= 6 cách */
    if (i === ids.length) {
      var lay = place(us), cost = overlap(lay) * 8, j;
      for (j = 0; j < ids.length; j++) cost += Math.abs(us[j] - TANK_LARGE[ids[j]].u) * W;
      if (cost < bestCost) { bestCost = cost; best = lay; }
      return;
    }
    for (var s = 0; s < 3; s++) if (!used[s]) {
      used[s] = 1; us.push(TANK_LARGE[ids[i]].slots[s]);
      pick(i + 1, used, us); us.pop(); used[s] = 0;
    }
  })(0, {}, []);
  return best.sort(function (a, b) { return a.x - b.x; });
}
/* Khoảng trống giữa các decor lớn (kể cả hai mép), rộng trước: chỗ cho
   lâu đài lấp ló phía sau và rương ở lớp trước, thay vì đè giữa cổng. */
function tankGaps(lay, X, W) {
  var edges = [X], out = [], i;
  lay.forEach(function (it) { edges.push(it.x - it.w / 2, it.x + it.w / 2); });
  edges.push(X + W);
  for (i = 0; i < edges.length; i += 2)
    if (edges[i + 1] > edges[i]) out.push({ x: snap((edges[i] + edges[i + 1]) / 2),
      w: edges[i + 1] - edges[i], inner: i > 0 && i < edges.length - 2 });
  return out.sort(function (a, b) { return b.w - a.w; });
}
var TANK_SINGLE = {
  rong:{art:'tank-rong',h:190,x:0.10,y:0.72}, da:{art:'tank-da',h:70,x:0.25,y:0.88},
  sanh:{art:'tank-sanh',h:128,x:0.74,y:0.80}, ruong:{art:'tank-ruong',h:100,x:0.82,y:0.84},
  sui:{art:'tank-sui',h:124,x:0.15,y:0.81}, lau:{art:'tank-lau',h:172,x:0.52,y:0.75},
  sen:{art:'tank-sen',h:92,x:0.76,y:0.15}, den:{art:'tank-den',h:128,x:0.92,y:0.80},
  guong:{art:'v8/props/tank-waterwheel',h:180,x:0.17,y:0.74},
  conglang:{art:'v8/props/tank-village-gate',h:172,x:0.50,y:0.75},
  nhasan:{art:'v8/props/tank-stilt-house',h:152,x:0.83,y:0.78},
  neo:{art:'v8/props/tank-anchor',h:140,x:0.29,y:0.79},
  thung:{art:'v8/props/tank-basket-boat',h:132,x:0.61,y:0.80},
  haidang:{art:'v8/props/tank-lighthouse',h:200,x:0.87,y:0.71},
  'tinh-the-mach':{art:'v16/tank/tinh-the-mach',h:172,x:0.18,y:0.78},
  'nam-den':{art:'v16/tank/nam-den',h:152,x:0.50,y:0.80},
  'thach-nhu':{art:'v16/tank/thach-nhu',h:208,x:0.82,y:0.74} };
function tankItemDefault(id, i) {
  if (TANK_SINGLE[id]) return TANK_SINGLE[id];
  /* 7 cúp: 0,13 + 6*0,123 = 0,868, cúp cuối còn nguyên trong bể */
  if (id.indexOf('cup-') === 0) return { art:cupArt(id.slice(4)),
    h:78, x:0.13 + (i || 0) * 0.123, y:0.86 };
  return null;
}
function drawTank(c, v) {
  var X = snap(v.x), Y = snap(v.y), W = snap(v.w), H = snap(v.h), t = v.t, i;
  texture(c, 'wood-light', X - 10, Y + H - 4, W + 20, 34, 8, 'rgba(90,55,25,.28)');
  pxFrame(c, X - 10, Y + H - 4, W + 20, 34, 8, 'rgba(70,45,28,.80)', 4);
  [0.25, 0.5, 0.75].forEach(function (u) {
    c.fillStyle = 'rgba(70,45,28,.60)'; c.fillRect(snap(X + W * u), Y + H + 2, 4, 24);
    circ(c, X + W * u - 14, Y + H + 14, 6, '#6e4328'); px(c, X + W * u - 16, Y + H + 10, 2, '#c08a52');
  });
  c.save(); rr(c, X, Y, W, H, 14); c.clip();
  /* Nền tranh đợt 11 không bao giờ mượn ảnh bể cũ lúc đang tải:
     cachedLayer khóa theo bg.id, mượn một nhịp là cache nhầm nền cũ
     vĩnh viễn. Ảnh chưa sẵn thì nhánh else tô màu đáy, khung sau ảnh
     về là vẽ đúng tranh. Năm nền màu cũ vẫn dùng bg-tank + tint. */
  var tankImg = v.bg.art ? v6img(v.bg.art) : asset('tank');
  var tankNight = v.bg.id === 'dem' || !!v.bg.night;
  if (tankImg) {
    blitLayer(c, cachedLayer('tankbg|' + X + '|' + Y + '|' + W + '|' + H + '|' + v.bg.id,
      W, H, function (g) {
        g.translate(-X, -Y);
        if (H / W > 0.85) drawCover(g, tankImg, X, Y, W, H, 0.62); /* ngắm toàn màn: cắt cover, không kéo dọc tranh */
        else drawSpriteAt(g, tankImg, X, Y, W, H);   /* 338x226 -> 676x452 đúng x2 */
        var tint = v.bg.art ? null
          : { xanh:null, sen:'rgba(20,150,125,.14)', hoang:'rgba(245,130,70,.24)',
              dem:'rgba(12,25,80,.42)', hong:'rgba(240,110,190,.22)' }[v.bg.id];
        if (tint) bands(g, X, Y, W, H, [tint, tint, tint]);
      }), X, Y);
    /* tia đèn bể + caustic nền cát: dither ô 2px, vẽ trước decor/cá */
    for (i = 0; i < 4; i++) {
      var trx = X + W * (0.20 + i * 0.20) + Math.sin(t * 0.4 + i * 1.9) * 8, tj;
      for (tj = 0; tj < 7; tj++)
        dither(c, trx - tj * 10, Y + 14 + tj * (H - 60) / 7, 30 - tj * 2, (H - 60) / 7 + 2,
               v.bg.id === 'hang' ? 'rgba(89,230,210,.16)' : tankNight ? 'rgba(190,215,255,.20)' : 'rgba(255,244,196,.20)', 1);
    }
    c.fillStyle = v.bg.id === 'hang' ? 'rgba(143,240,220,.34)' : 'rgba(255,240,190,.40)';
    for (i = 0; i < 22; i++) {
      var tcx = X + ((hash(i * 17) * W + Math.sin(t + i) * 12 + W) % W);
      c.fillRect(snap(tcx), snap(Y + H - 14 - hash(i * 7) * 44), snap(10 + hash(i * 3) * 24), 2);
    }
    dither(c, X, Y + H - 18, W, 18, 'rgba(5,26,40,.35)', 1);
    if (tankNight && v.bg.id !== 'hang') for (i = 0; i < 30; i++) {
      c.save(); c.globalAlpha = alphaStep(0.35 + Math.abs(Math.sin(t * 2 + i)) * 0.65);
      px(c, X + hash(i * 13) * W, Y + hash(i * 7) * H * 0.55, i % 3 ? 2 : 4, '#dcecff'); c.restore();
    }
  } else { c.fillStyle = v.bg.bot; c.fillRect(X, Y, W, H); }
  var floor = Y + H - 14, decor = v.decor || [];
  var layout = v.layout || {};
  function isCustom(id) { return !!v.simpleDecor || !!layout[id]; }
  function has(id) { return decor.indexOf(id) >= 0 && !isCustom(id); }
  var large = tankLargeLayout(decor.filter(function (id) { return !isCustom(id); }), X, W);
  if (large.length) {
    /* Có decor lớn: món cũ GIỮ ĐỦ nhưng đổi lớp/cỡ cho khỏi đè tâm món
       lớn — rong nép hai mép phía sau, lâu đài lấp ló ở khoảng trống
       rộng nhất phía sau, san hô/đá/sủi/rương/đèn sao thành dải nhỏ lớp
       trước trên cát (đè chân đế là tự nhiên, không che mái/cửa/đèn).
       Mọi sprite đứng yên; chỉ bọt sủi nổi như cũ, quầng sáng tĩnh. */
    var gaps = tankGaps(large, X, W);
    if (has('rong')) {
      drawAnchored(c, 'tank-rong', X + W * 0.05, floor, 192, 0.5, 1.0);
      drawAnchored(c, 'tank-rong', X + W * 0.96, floor, 168, 0.5, 1.0, { flip: true });
    }
    if (has('lau') && gaps.length)
      drawAnchored(c, 'tank-lau', clamp(gaps[0].x, X + 72, X + W - 72), floor, 150, 0.5, 1.0);
    large.forEach(function (it) {
      if (it.id === 'haidang') {          /* quầng đèn manifest: tâm (x, floor-178) */
        ditherEllipse(c, it.x, floor - 178, 62, 62, 'rgba(255,220,140,.42)', 1);
        ditherEllipse(c, it.x, floor - 178, 36, 36, 'rgba(255,232,170,.48)', 2);
      } else if (it.id === 'nhasan')      /* cửa tròn sáng: (x-18, floor-88) */
        ditherEllipse(c, it.x - 18, floor - 88, 40, 40, 'rgba(255,220,140,.38)', 1);
      else if (it.id === 'tinh-the-mach') {
        ditherEllipse(c, it.x, floor - 96, 66, 66, 'rgba(89,230,210,.36)', 1);
        ditherEllipse(c, it.x, floor - 96, 38, 38, 'rgba(143,240,220,.40)', 2);
      } else if (it.id === 'nam-den')
        ditherEllipse(c, it.x, floor - 84, 58, 58, 'rgba(255,180,210,.30)', 1);
      else if (it.id === 'thach-nhu')
        ditherEllipse(c, it.x, floor - 188, 42, 42, 'rgba(143,240,220,.36)', 1);
      drawAnchored(c, it.art, it.x, floor, it.h, 0.5, 1.0);
    });
    if (has('sanh')) {
      drawAnchored(c, 'tank-sanh', X + W * 0.34, floor + 4, 80, 0.5, 1.0, { flip: true });
      drawAnchored(c, 'tank-sanh', X + W * 0.73, floor + 4, 68, 0.5, 1.0);
    }
    if (has('da')) {
      drawAnchored(c, 'tank-da', X + W * 0.47, floor + 6, 46, 0.5, 1.0);
      drawAnchored(c, 'tank-da', X + W * 0.87, floor + 6, 38, 0.5, 1.0, { flip: true });
    }
    if (has('ruong')) {
      /* rương ưu tiên khoảng trống GIỮA hai món lớn chưa dùng cho lâu đài,
         không nép mép đè máy sủi/đèn sao */
      var rg = gaps.filter(function (g) { return g.inner && g !== gaps[0]; })[0] ||
        (large.length === 1 ? { x: gaps[0].x + (gaps[0].x < X + W / 2 ? 150 : -150) } : gaps[1]);
      drawAnchored(c, 'tank-ruong', rg ? clamp(rg.x, X + 56, X + W - 56) : X + W * 0.62,
                   floor + 6, 78, 0.5, 1.0);
    }
    if (has('sui')) {
      var ax2 = X + W * 0.075;
      drawAnchored(c, 'tank-sui', ax2, floor + 4, 104, 0.5, 1.0);
      for (i = 0; i < 24; i++) {
        var prog2 = (t * (0.25 + hash(i) * 0.2) + hash(i * 7)) % 1;
        c.save(); c.globalAlpha = alphaStep(1 - prog2 * 0.5);
        bubble(c, ax2 + (hash(i * 3) - 0.5) * 38 + Math.sin(t * 4 + i) * 6,
               floor - 34 - prog2 * (H - 110), 3 + hash(i) * 6);
        c.restore();
      }
    }
    if (has('den')) {
      ditherEllipse(c, X + W * 0.95, floor - 64, 52, 52, 'rgba(255,220,140,.45)', 1);
      ditherEllipse(c, X + W * 0.95, floor - 64, 30, 30, 'rgba(255,230,170,.50)', 2);
      drawAnchored(c, 'tank-den', X + W * 0.95, floor + 4, 98, 0.5, 1.0);
    }
  } else {
    if (has('rong')) {
      drawAnchored(c, 'tank-rong', X + W * 0.075, floor, 206, 0.5, 1.0);
      drawAnchored(c, 'tank-rong', X + W * 0.945, floor, 178, 0.5, 1.0, { flip: true });
      drawAnchored(c, 'tank-rong', X + W * 0.36, floor, 118, 0.5, 1.0, { alpha: 0.92 });
    }
    if (has('lau')) drawAnchored(c, 'tank-lau', X + W * 0.52, floor, 182, 0.5, 1.0);
    if (has('sanh')) {
      drawAnchored(c, 'tank-sanh', X + W * 0.74, floor, 142, 0.5, 1.0);
      drawAnchored(c, 'tank-sanh', X + W * 0.27, floor, 92, 0.5, 1.0, { flip: true });
    }
    if (has('da')) {
      drawAnchored(c, 'tank-da', X + W * 0.20, floor + 2, 76, 0.5, 1.0);
      drawAnchored(c, 'tank-da', X + W * 0.86, floor + 2, 58, 0.5, 1.0, { flip: true });
    }
    if (has('sui')) {
      var ax = X + W * 0.13;
      drawAnchored(c, 'tank-sui', ax, floor, 132, 0.5, 1.0);
      for (i = 0; i < 24; i++) {
        var prog = (t * (0.25 + hash(i) * 0.2) + hash(i * 7)) % 1;
        c.save(); c.globalAlpha = alphaStep(1 - prog * 0.5);
        bubble(c, ax + (hash(i * 3) - 0.5) * 42 + Math.sin(t * 4 + i) * 6,
               floor - 40 - prog * (H - 110), 3 + hash(i) * 6);
        c.restore();
      }
    }
    if (has('ruong')) drawAnchored(c, 'tank-ruong', X + W * 0.82, floor + 2, 108, 0.5, 1.0);
    if (has('den')) {
      ditherEllipse(c, X + W * 0.93, floor - 92, 70, 70, 'rgba(255,220,140,.50)', 1);
      ditherEllipse(c, X + W * 0.93, floor - 92, 42, 42, 'rgba(255,230,170,.55)', 2);
      drawAnchored(c, 'tank-den', X + W * 0.93, floor, 138, 0.5, 1.0);
    }
  }
  if (has('sen') && !isCustom('sen')) {
    drawAnchored(c, 'tank-sen', X + W * 0.76, Y + 40 + Math.sin(t * 1.8) * 4, 96, 0.5, 0.35);
    drawAnchored(c, 'tank-sen', X + W * 0.20, Y + 36 + Math.sin(t * 1.8 + 2) * 4, 72, 0.5, 0.35, { flip: true });
  }
  /* V13: món đã kéo (hoặc mọi món trong chế độ sắp xếp) + cúp thủy quái.
     Vị trí chuẩn hóa là TÂM món như logic; rect trả về để app bắt chạm. */
  var decorRects = [], decorScale = clamp(H / 404, 1, 1.3);
  var customIds = decor.filter(isCustom).concat(v.trophies || []);
  customIds.forEach(function (id, ci) {
    var d = tankItemDefault(id, (v.trophies || []).indexOf(id)); if (!d) return;
    var pos = layout[id] || d, hh = snap(d.h * decorScale);
    var cx3 = X + W * pos.x, cy3 = Y + H * pos.y;
    var r3 = drawAnchored(c, d.art, cx3, cy3 + hh / 2, hh, 0.5, 1.0);
    if (id === 'sui') for (i = 0; i < 16; i++) {
      var bp3 = (t * (0.25 + hash(i) * 0.2) + hash(i * 7)) % 1;
      bubble(c, cx3 + (hash(i * 3) - 0.5) * 38, cy3 + hh / 2 - 30 - bp3 * Math.max(60, cy3 - Y), 3 + hash(i) * 6);
    }
    decorRects.push({ id:id, x:r3 ? r3.x : cx3 - 50, y:r3 ? r3.y : cy3 - hh / 2,
      w:r3 ? r3.w : 100, h:hh, cx:cx3, cy:cy3, nx:pos.x, ny:pos.y });
    if (v.arrange) {
      var rr3 = decorRects[decorRects.length - 1];
      pxFrame(c, rr3.x - 4, rr3.y - 4, rr3.w + 8, rr3.h + 8, 12,
        v.dragId === id ? '#ffe08a' : 'rgba(255,255,255,.85)', v.dragId === id ? 5 : 3);
    }
  });
  c.fillStyle = 'rgba(255,255,255,.55)';              /* mặt nước bể: vạch pixel */
  for (i = 0; i < W / 16; i++)
    c.fillRect(snap(X + i * 16), snap(Y + 10 + Math.sin(i * 0.8 + t * 3) * 4), 12, 4);
  var positions = [], tankFish = v.fish || [];
  /* Bể đông: cá nhỏ lại theo số con rồi tách nhau bằng vài vòng đẩy
     elip xác định. Vẫn là hàm thuần của t (không trạng thái, không giật
     khi mở lại), vị trí trả về cho vùng chạm là vị trí sau khi tách. */
  var crowd = tankFish.length > 10
    ? Math.max(0.68, Math.sqrt(10 / tankFish.length)) : 1;
  var swim = tankFish.map(function (f, idx) {
    var size = Math.max(54, Math.max(70, Math.min(182,
      54 + f.sizeCm * 1.2 + (f.growth || 0) * 36)) * crowd);
    if (f.monsterBaby) size = Math.max(size, 184 * crowd);
    var speed = 0.028 + hash(idx * 7 + 1) * 0.03;
    var prog2 = (t * speed + hash(idx * 13 + 2)) % 1;
    var dir = prog2 < 0.5 ? 1 : -1;
    var u = prog2 < 0.5 ? prog2 * 2 : (1 - prog2) * 2;
    u = u * u * (3 - 2 * u);
    var margin = size * 0.58 + 14;
    return { f:f, idx:idx, size:size, dir:dir, margin:margin,
      x:X + margin + u * Math.max(40, W - margin * 2),
      y:clamp(Y + H * (0.18 + hash(idx * 17 + 3) * 0.56) +
        Math.sin(t * (0.9 + hash(idx) * 0.8) + idx * 2.4) * 24,
        Y + 92, Y + H - 92) };
  });
  if (v.lure && v.lure.strength > 0) {
    /* Thức ăn/ngón tay: vài con gần nhất bơi lại, sức kéo do app tăng dần
       theo tuổi viên thức ăn nên không con nào dịch chuyển tức thời. */
    swim.slice().sort(function (a, b) {
      return Math.hypot(a.x - v.lure.x, a.y - v.lure.y) - Math.hypot(b.x - v.lure.x, b.y - v.lure.y);
    }).slice(0, v.lure.count || 5).forEach(function (a, li) {
      var off = [[-70,18],[66,26],[-36,58],[42,66],[0,92],[-96,62]][li % 6];
      var tx3 = clamp(v.lure.x + off[0], X + a.margin, X + W - a.margin);
      var ty3 = clamp(v.lure.y + off[1], Y + 76, Y + H - 76);
      a.x += (tx3 - a.x) * v.lure.strength; a.y += (ty3 - a.y) * v.lure.strength;
      a.dir = tx3 >= a.x ? 1 : -1;
    });
  }
  for (var pass = 0; pass < 4; pass++) {
    for (i = 0; i < swim.length; i++) for (var j = i + 1; j < swim.length; j++) {
      var a = swim[i], b = swim[j];
      var rx = (a.size + b.size) * 0.43, ry = (a.size + b.size) * 0.23 + 18;
      var dx = b.x - a.x, dy = b.y - a.y;
      if (!dx && !dy) dy = (j % 2 ? 1 : -1) * 4;
      var q = Math.sqrt(dx * dx / (rx * rx) + dy * dy / (ry * ry));
      if (q >= 1 || !q) continue;
      var push = (1 - q) * 0.42 / q;
      a.x -= dx * push; b.x += dx * push;
      a.y -= dy * push * 1.35; b.y += dy * push * 1.35;
    }
    swim.forEach(function (a) {
      a.x = clamp(a.x, X + a.margin, X + W - a.margin);
      a.y = clamp(a.y, Y + 82, Y + H - 82);
    });
  }
  swim.forEach(function (a) {
    if (a.f.monsterBaby) drawMonster(c, a.f.monsterId + '-con', a.x, a.y, a.size, a.dir, t,
             { phase: a.idx * 1.9, frameMs: 210, maxH: a.size * 0.66 });
    else drawFish(c, a.f.sp, a.f.variant, a.x, a.y, a.size, a.dir, t,
             { phase: a.idx * 1.9, frameMs: 185 });
    positions.push({ x: a.x, y: a.y, size: a.size });
  });
  if (v.foodFx > 0) for (i = 0; i < 34; i++) {
    var fp = ((1 - v.foodFx) * 1.4 + hash(i * 7) * 0.5) % 1.2;
    if (fp <= 1) px(c, X + W * (0.2 + hash(i * 11) * 0.6) + Math.sin(t * 3 + i) * 8,
                    Y + 20 + fp * (H - 90), 6, i % 3 ? '#c98a4a' : '#e8b06a');
  }
  (v.pellets || []).forEach(function (pl) {
    for (i = 0; i < 9; i++)
      px(c, pl.x + (hash(i * 11 + pl.seed) - 0.5) * 54 + Math.sin(t * 3 + i) * 4,
         pl.y + hash(i * 7 + pl.seed) * 30, 6, i % 3 ? '#c98a4a' : '#e8b06a');
  });
  if (v.clean !== undefined && v.clean < 62) {
    var dirt = Math.round((62 - v.clean) / 62 * 4) / 4;   /* bẩn theo bậc, kèm đốm rêu dither */
    c.fillStyle = 'rgba(90,110,70,' + (dirt * 0.42) + ')'; c.fillRect(X, Y, W, H);
    if (dirt >= 0.5) dither(c, X, Y + H - 70, W, 70, 'rgba(70,95,55,.50)', 1);
  }
  c.fillStyle = 'rgba(255,255,255,.13)';              /* vệt kính phẳng bậc thang */
  for (i = 0; i < 12; i++) c.fillRect(snap(X + 52 + i * 10), snap(Y + H - (i + 1) * H / 12), 58, even(H / 12) + 2);
  c.fillStyle = 'rgba(255,255,255,.20)';
  for (i = 0; i < 12; i++) c.fillRect(snap(X + 132 + i * 10), snap(Y + H - (i + 1) * H / 12), 16, even(H / 12) + 2);
  /* v10: nhãn tên vẽ SAU CÙNG (trên cá, trang trí, thức ăn, rêu và vệt
     kính) nên không con cá nào che mất chữ nữa; nhãn kẹp trong bể và
     tự né nhau theo chiều dọc — hai nhãn không bao giờ chồng nhau. */
  if (!v.arrange && window.CCPixelFont && window.CCPixelFont.draw && window.CCPixelFont.measure) { /* v13 QA: sắp xếp ẩn tên cá, chỉ khung kéo */
    var placed = [];
    swim.forEach(function (a) {
      if (!a.f.name) return;
      var tw = Math.min(W - 16, even(window.CCPixelFont.measure(a.f.name, 20, 700) + 28));
      var nx = snap(clamp(a.x - tw / 2, X + 8, X + W - 8 - tw));
      var base = a.y - a.size * 0.30 - 46, ny = null;
      [0, -44, 44, -88, 88, -132, 132, -176, 176, -220, 220].forEach(function (off) {
        if (ny !== null) return;
        var cy = snap(clamp(base + off, Y + 8, Y + H - 48));
        var hit = placed.some(function (q) {
          return nx < q.x + q.w + 6 && q.x < nx + tw + 6 &&
                 cy < q.y + 46 && q.y < cy + 46; });
        if (!hit) ny = cy;
      });
      if (ny === null) ny = snap(clamp(base, Y + 8, Y + H - 48));
      placed.push({ x: nx, y: ny, w: tw });
      c.fillStyle = 'rgba(18,52,66,.92)'; rr(c, nx, ny, tw, 40, 8); c.fill();
      window.CCPixelFont.draw(c, a.f.name, snap(nx + tw / 2), ny + 20, 20, '#fff6e2',
                              'center', 700, { baseline: 'middle' });
    });
  }
  c.restore();
  pxFrame(c, X - 6, Y - 6, W + 12, H + 12, 14, '#173a46', 10);
  pxFrame(c, X + 4, Y + 4, W - 8, H - 8, 12, 'rgba(210,240,250,.95)', 4);
  [[X - 6, Y - 6], [X + W - 10, Y - 6], [X - 6, Y + H - 10], [X + W - 10, Y + H - 10]].forEach(function (cn) {
    pxRect(c, cn[0], cn[1], 16, 16, '#0f2b36'); px(c, cn[0] + 4, cn[1] + 4, 4, '#c9973f'); px(c, cn[0] + 4, cn[1] + 4, 2, '#ffe08a');
  });
  texture(c, 'wood-dark-teal', X + 42, Y - 20, W - 84, 22, 8, 'rgba(4,22,32,.35)');
  pxFrame(c, X + 42, Y - 20, W - 84, 22, 8, 'rgba(240,215,170,.75)', 2);
  c.fillStyle = '#ffedb4'; c.fillRect(snap(X + 74), snap(Y - 4), snap(W - 148), 6);
  positions.decorRects = decorRects;
  return positions;
}

/* Ảnh thu nhỏ cảnh ĐÚNG LƯỚI cho app.js (thay c.scale(196/720) làm nhoè
   toàn bộ): render cảnh ngoài màn hình, hạ nearest về native của ô đích,
   phóng x2. Cache theo địa điểm/môi trường/cỡ, làm mới 2 lần/giây. */
var THUMB_CACHE = {};
function drawSceneThumb(c, v, x, y, w, h) {
  var env = v.env || {};
  var key = [v.loc.id, env.night ? 1 : 0, env.dusk ? 1 : 0, env.weather || '', env.event || '',
             even(w), even(h), Math.floor(v.t * 2)].join('|');
  var buf = THUMB_CACHE[key];
  if (!buf) {
    if (Object.keys(THUMB_CACHE).length > 40) THUMB_CACHE = {};
    var off = document.createElement('canvas');
    off.width = snap(v.w); off.height = snap(v.h);
    var g = off.getContext('2d'); g.imageSmoothingEnabled = false;
    var vv = Object.assign({}, v, { x: 0, y: 0 });
    drawScene(g, vv);
    buf = THUMB_CACHE[key] = spriteBuffer(off, 0, 0, off.width, off.height,
                                          even(w), even(h), false, 0, undefined, false);
  }
  return blit(c, buf, x, y);
}
/* Huy hiệu/set/đơn hàng dùng chung: đĩa pixel 2 vòng + icon ở giữa */
function drawBadge(c, iconName, cx, cy, size, ring, fill) {
  var path = iconName.indexOf('/') >= 0 ? iconName : 'icons/' + iconName;
  var r = even(size / 2), ox = snap(cx) - r - 4, oy = snap(cy) - r - 4;
  function paint(g) {
    circ(g, cx, cy + 4, r, 'rgba(8,38,52,.35)');
    circ(g, cx, cy, r, ring || '#c9973f');
    circ(g, cx, cy, r - 6, fill || '#123d4a');
    pxEllipse(g, cx, cy, r - 6, r - 6, 'rgba(255,240,194,.85)', true);
    return drawImg(g, path, cx, cy, size * 0.72, size * 0.72);
  }
  if (!v6img(path)) return paint(c);   /* icon đang tải: vẽ thẳng, không cache thiếu icon */
  blitLayer(c, cachedLayer(
    'badge|' + path + '|' + size + '|' + (ring || '') + '|' + (fill || '') + '|' +
      (((ox % PX) + PX) % PX) + '|' + (((oy % PX) + PX) % PX),
    r * 2 + 8, r * 2 + 12, function (g) { g.translate(-ox, -oy); paint(g); }), ox, oy);
  return true;
}

/* Thanh tiến độ pixel dùng chung (đơn hàng/sự kiện/set): rãnh đặc,
   phần đầy theo ô 4px + vệt sáng trên, không bo mịn */
function drawPxBar(c, x, y, w, h, u, col, back) {
  x = snap(x); y = snap(y); w = snap(w); h = even(h);
  pxRect(c, x, y, w, h, back || '#0f2b36');
  var fw = Math.round(clamp(u, 0, 1) * (w - PX * 2) / PX) * PX;
  if (fw > 0) {
    pxRect(c, x + PX, y + PX, fw, h - PX * 2, col || '#35a7b8');
    pxRect(c, x + PX, y + PX, fw, PX, 'rgba(255,255,255,.55)');
    dither(c, x + PX, y + h - PX * 2, fw, PX, 'rgba(4,22,32,.35)', 2);
  }
  pxFrame(c, x, y, w, h, 8, 'rgba(240,215,170,.80)', 2);
}
function requested() { return Object.keys(IMGS); }
window.CCArt = { PX: PX, rr: rr, circ: circ, ell: ell, line: line, grad: grad, bands: bands, shade: shade,
  hash: hash, snap: snap, px: px, sparkle: sparkle, bubble: bubble, ripple: ripple, pxEllipse: pxEllipse,
  drawFish: drawFish, drawMonster: drawMonster, drawNPC: drawNPC, setCosmetics: setCosmetics, preloadCosmetics: preloadCosmetics, cosmeticsReady: cosmeticsReady, cosmeticsNow: function () { return Object.assign({}, COSMETICS_NOW); }, monsterMeta: MONSTER_META, tankItemDefault: tankItemDefault, drawCat: drawCat, drawCharacter: drawCharacter, drawScene: drawScene,
  drawTank: drawTank, tankLargeLayout: tankLargeLayout, asset: asset, drawCover: drawCover,
  locBadge: locBadge, cupArt: cupArt, rodArt: rodArt, baitArt: baitArt, resolve: resolve,
  pxFrame: pxFrame, ditherEllipse: ditherEllipse, pxRect: pxRect, dither: dither, alphaStep: alphaStep, quantRot: quantRot,
  drawSprite: drawSprite, drawSpriteAt: drawSpriteAt, drawSceneThumb: drawSceneThumb,
  drawBadge: drawBadge, drawPxBar: drawPxBar, cachedLayer: cachedLayer, blitLayer: blitLayer,
  cacheStats: function () { return { layers: LAYER_CACHE.size, layerMB: +(LAYER_BYTES / 1048576).toFixed(1),
    sprites: PX_CACHE.size, spriteMB: +(PX_BYTES / 1048576).toFixed(1) }; },
  v6img: v6img, v3img: v6img, drawImg: drawImg, icon: icon, item: item, texture: texture,
  drawAnchored: drawAnchored, fishMeta: FISH_META, actors: ACTORS,
  v6Ready: function () { return requested().filter(function (k) { return IMGS[k].ready; }); },
  v6Failed: function () { return requested().filter(function (k) { return IMGS[k].failed; }); },
  v6Requested: requested,
  v3Ready: function () { return requested().filter(function (k) { return IMGS[k].ready; }); },
  v3Failed: function () { return requested().filter(function (k) { return IMGS[k].failed; }); },
  v3Requested: requested,
  v4Ready: function () { return actorFiles().filter(function (k) { return IMGS[k] && IMGS[k].ready; }); },
  v4Failed: function () { return actorFiles().filter(function (k) { return IMGS[k] && IMGS[k].failed; }); },
  v4Requested: actorFiles, v4MetadataPlaceholder: false,
  preloadFight: preloadFight, fightAssetsState: fightAssetsState,
  lastFightDraw: function () { return LAST_FIGHT_DRAW ? Object.assign({}, LAST_FIGHT_DRAW) : null; },
  lastCharDraw: function () { return LAST_CHAR_DRAW ? Object.assign({}, LAST_CHAR_DRAW) : null; },
  lastCatDraw: function () { return LAST_CAT_DRAW ? Object.assign({}, LAST_CAT_DRAW) : null; },
  actorFrame: actorFrame, actorTiming: ACTOR_FRAME,
  fightDrawStats: function () { return Object.assign({}, FIGHT_STATS); },
  assetsReady: function () { return requested().filter(function (k) { return IMGS[k].ready; }); } };
})();
