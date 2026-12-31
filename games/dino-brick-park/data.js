// Your 39 models: file, name, model yaw that makes it face +z, length in metres, pen, body kind, fact
const P=Math.PI,X=-P/2,B=P,F=0,L=P/2;
// how many of each model live in the park
const HERD={'jp2-buck':1,'jp2-junior':1,'jwcc-toro':3,'jwd-blue':2,'jp-dilophosaurus':3,'christmas-dilophosaurus':2,'jw-alive-troodon':6,'jp3-spinosaurus':2,'jwr-spinosaurus-20':2,'barionyx':5,'apatosaurus':2,'jp2-parasaurolophus':2,'jwr-parasaurolophus':2,'jwcc-parasaurolophus-lux':2,'jw-alive-lego-iguanodon':5,'2026-baby-stegosaurus':1,'jwcc-bumpy':2,'jwr-mosasaurus':1,'plesiosaurus':3,'jwr-quetzalcoatlus-flying':2,'jwr-quetzalcoatlus':1,'new-aquilops':6,'new-stygimoloch':5,'new-stegosaurus':3,'new-baby-stegosaurus':2,'new-ankylosaurus':3,'new-brick-dino':2,'new-pteranodon':2,'new-baby-pteranodon':2,'jwr-mutadon':2,'jurassic-world-rebirth-mutadon':2,'baby-mutadon':2,'two-headed-raptor':2,'spinoraptor-remake':2};
export const DINOS=[
['new-trex','Orange T-Rex',B,14,'rex','b','Its teeth were as long as bananas.'],
['new-rebirth-trex','Rebirth T-Rex',B,14,'rex','b','It could smell food from far away.'],
['new-trex-jp','Classic T-Rex',B,13.5,'rex','b','The strongest bite of any land animal.'],
['new-baby-trex','Little Rex',B,6.4,'rex','b','A young T-Rex was fast and skinny.'],
['new-aquilops','Aquilops',B,3.2,'aqui','b','A real Aquilops was about as big as a rabbit.'],
['new-stygimoloch','Stygimoloch',B,5.2,'styg','b','It had a thick dome of bone on its head.'],
['new-stegosaurus','Stegosaurus',B,9.2,'stego','q','Its tail spikes were its best weapon.'],
['new-baby-stegosaurus','Young Stegosaurus',B,4.8,'stego','q','Its back plates grew as it got older.'],
['new-ankylosaurus','Ankylosaurus',B,8.4,'anky','q','That tail club could break bones.'],
['new-brick-dino','Brown Carnotaurus',B,9.2,'toro','b','It had two horns above its eyes.'],
['new-mosasaurus','Striped Mosasaurus',B,17,'lagoon','s','A giant sea lizard, not a dinosaur.'],
['new-pteranodon','Pteranodon',B,3.5,'sky','f','It had a long crest and no teeth.'],
['new-baby-pteranodon','Young Pteranodon',B,2.2,'sky','f','It could fly when it was still very small.'],
['2026-baby-stegosaurus','Baby Stegosaurus',X,4.6,'stego','q','Its back plates helped it warm up and cool down.'],
['jp2-junior','Junior the T-Rex',B,8,'rex','b','A young T-Rex was fast and skinny.'],
['jwcc-bumpy','Bumpy the Ankylosaurus',B,6,'anky','q','That tail club could break bones.'],
['jp2-buck','Buck the T-Rex',B,14,'rex','b','The strongest bite of any land animal.'],
['jwcc-toro','Toro the Carnotaurus',F,9.5,'toro','b','Carnotaurus means meat-eating bull.'],
['jwd-blue','Blue',B,4.6,'raptor','b','Raptors were clever pack hunters.'],
['custom-lego-jwr-velociraptor','Ghost Raptor',B,4.6,'raptor','b','Its curved toe claw stayed off the ground.'],
['jp3-velociraptor','Quill Raptor',B,4.6,'raptor','b','Quills show raptors were close to birds.'],
['jp3-velociraptor-alpha','Alpha Raptor',B,5.2,'raptor','b','The leader of this pack.'],
['animated-lego-jp3-velociraptor','Scout Raptor',B,4.4,'raptor','b','A stiff tail helped it turn at speed.'],
['accurate-velociraptor','Pyroraptor',X,4.6,'raptor','b','Its name means fire thief.'],
['jp-dilophosaurus','Dilophosaurus',X,5,'dilo','b','It had two thin crests on its head.'],
['christmas-dilophosaurus','Holiday Dilophosaurus',X,5,'dilo','b','The only dinosaur dressed for December.'],
['jw-alive-troodon','Troodon',B,3.8,'troo','b','A big brain for its small body.'],
['jp3-spinosaurus','Spinosaurus',X,14,'spino','b','Longer than a T-Rex, and it loved fish.'],
['jwr-spinosaurus-20','Sunset Spinosaurus',X,13.5,'spino','b','Its sail was taller than a person.'],
['barionyx','Baryonyx',X,9,'bary','b','It hooked fish with a giant thumb claw.'],
['apatosaurus','Apatosaurus',B,22,'giants','q','It could crack its tail like a whip.'],
['jurassic-world-apatosaurus','Patched Apatosaurus',L,21,'giants','q','It swallowed leaves without chewing.'],
['diplodocus','Diplodocus',X,23,'giants','q','One of the longest animals ever.'],
['jwr-titanosaurus','Titanosaurus',B,24,'giants','q','Heavier than ten elephants.'],
['jp2-parasaurolophus','Parasaurolophus',B,9,'para','b','Its crest worked like a trumpet.'],
['jwr-parasaurolophus','Blue-striped Parasaurolophus',B,9,'para','b','Herds called to each other with deep hoots.'],
['jwcc-parasaurolophus-lux','Lux, the Glowing Parasaurolophus',B,8.6,'para','b','Lux shines pink at night.'],
['jw-alive-lego-iguanodon','Iguanodon',B,8.5,'iguan','b','It had a spike for a thumb.'],
['jwr-mosasaurus','Mosasaurus',B,16,'lagoon','s','A giant sea lizard, not a dinosaur.'],
['plesiosaurus','Plesiosaurus',B,8,'lagoon','s','It flew underwater with four flippers.'],
['jwr-quetzalcoatlus-flying','Quetzalcoatlus in Flight',F,4.2,'sky','f','Wings as wide as a small plane.'],
['jwr-quetzalcoatlus','Quetzalcoatlus',X,4.6,'sky','f','On the ground it stood tall as a giraffe.'],
['jwr-distortus-rex','Distortus Rex',L,13,'hybrid','b','A lab mistake. Keep the door shut.'],
['two-headed-raptor','Two-headed Raptor',F,5.5,'hybrid','b','Twice the teeth, half the agreement.'],
['spinoraptor-remake','Spinoraptor',B,6.5,'hybrid','b','Part spinosaur, part raptor.'],
['jwr-mutadon','Mutadon',F,5.6,'muta','f','A winged raptor made in the lab.'],
['jurassic-world-rebirth-mutadon','Red-wing Mutadon',L,5.6,'muta','f','It glides more than it flies.'],
['baby-mutadon','Baby Mutadon',B,4.4,'muta','f','Small, winged and always hungry.'],
['marvel-dino','Devil Dino',B,8.5,'hybrid','b','Bright red and very grumpy.']
].map(([f,name,yaw,len,pen,kind,fact],i)=>({f,name,yaw,len,pen,kind,fact,i,n:HERD[f]||1}));
// Closed enclosures. x,z = middle of the front wall, a = direction the front faces, w = width, d = depth, h = wall height
const pen=(x,z,a,w,d,name,o)=>{const s=Math.round(Math.sin(a)),c=Math.round(Math.cos(a)),cx=x-s*d/2,cz=z-c*d/2,W=s?d:w,D=s?w:d;return{x,z,a,w,d,name,h:6.4,...o,cx,cz,x0:cx-W/2,x1:cx+W/2,z0:cz-D/2,z1:cz+D/2,
 // local (along the wall, outward) to world
 at:(u,v)=>[x+c*u+s*v,z-s*u+c*v]}};
export const PENS={
rex:pen(62,32,-P/2,56,66,'Tyrannosaurus',{h:8.4,food:'goat',col:'#b3261c',house:'bunker'}),
toro:pen(62,-32,-P/2,48,54,'Carnotaurus',{food:'meat',col:'#c4581d',house:'volcano'}),
raptor:pen(-62,34,P/2,46,48,'Velociraptor',{food:'meat',col:'#2f6f9e',house:'cells',roof:1}),
dilo:pen(-62,-22,P/2,44,50,'Dilophosaurus',{food:'meat',col:'#5d9a2f',house:'dome',roof:1}),
spino:pen(-66,-74,0,76,62,'Spinosaurus',{food:'fish',col:'#1f7d84',house:'dock'}),
hybrid:pen(10,-74,0,56,46,'Hybrids',{food:'meat',col:'#7a3fa0',house:'tanks'}),
aqui:pen(-14,94,P/2,42,40,'Aquilops',{food:'fruit',col:'#e0733a',house:'logs'}),
iguan:pen(-14,274,P/2,44,46,'Iguanodon',{food:'fruit',col:'#9c7a3c',house:'ruins'}),
para:pen(-14,144,P/2,46,56,'Parasaurolophus',{food:'fruit',col:'#d2701f',house:'thatch'}),
giants:pen(-14,208,P/2,74,100,'Long-necks',{food:'hay',col:'#3e7d4c',house:'barn'}),
stego:pen(14,92,-P/2,42,46,'Stegosaurus',{food:'hay',col:'#d9a514',house:'nest'}),
anky:pen(14,137,-P/2,42,46,'Ankylosaurus',{food:'hay',col:'#2c9c7c',house:'cave'}),
bary:pen(14,184,-P/2,46,46,'Baryonyx',{food:'fish',col:'#7d2c33',house:'stilt'}),
troo:pen(14,231,-P/2,42,46,'Troodon',{food:'meat',col:'#8cc22a',house:'burrow',roof:1}),
styg:pen(14,278,-P/2,42,46,'Stygimoloch',{food:'fruit',col:'#b8602c',house:'rocks'})};
Object.keys(PENS).forEach((k,i)=>{PENS[k].k=k;PENS[k].no=i+1});
export const YARDS={goats:{x0:20,x1:38,z0:14,z1:30,name:'Goat Farm',h:1.3}};
export const LAGOON={x:88,z:-112,r:32},TOWER={x:0,z:-20,h:30},POOLS=[{x:-66,z:-112,rx:28,rz:15},{x:42,z:184,rx:10,rz:14}];
export const DOMES={sky:{x:100,z:112,r:25,name:'Flying reptiles',no:16},muta:{x:100,z:174,r:24,name:'Mutadon',no:17}};
export const GENS=[[-30,-46],[33,-44],[32,44]];
export const PAD={x:-27,z:46,r:8},LAB={x0:-41,x1:-15,z0:8,z1:34,h:7},CONSOLE={x:9,z:-9},WHEEL={x:28,z:-14,r:10.5},CAROUSEL={x:-27,z:-16,r:7.5};
export const ROADS=[[-48,60,48,60],[48,60,48,-60],[48,-60,-48,-60],[-48,-60,-48,60],[0,60,0,304],[-48,0,48,0],[48,60,66,72],[66,72,70,108],[70,108,72,172],[48,-60,88,-73],[0,0,0,60],[-27,56,-27,60],[-48,5.5,-140,5.5]];
// what each enclosure costs, what every animal earns per minute, and how likely it is to break out
const E_=(c,v,b)=>({cost:c,val:v,wildN:b});
export const ECON={aqui:E_(400,60,3),troo:E_(900,75,3),stego:E_(1500,90,2),styg:E_(2200,110,2),anky:E_(3000,130,2),para:E_(5000,170,2),dilo:E_(7000,210,2),iguan:E_(9000,240,2),raptor:E_(12000,280,2),sky:E_(15000,250,0),bary:E_(18000,320,1),toro:E_(22000,400,1),giants:E_(27000,520,1),spino:E_(32000,560,1),lagoon:E_(36000,520,0),muta:E_(40000,450,0),hybrid:E_(46000,640,0),rex:E_(50000,950,1)};
export const ORDER=Object.keys(ECON);
export const FOREST={x:-452,z:70,rx:190,rz:236},PATH=[[-250,50],[-272,56],[-300,72],[-334,50],[-372,62],[-398,108],[-440,122],[-478,88],[-520,72]],LAIR=[[-398,108],[-478,88],[-334,50]],TRACKS=[[-140,5.5,-200,22],[-200,22,-250,50],[-170,14,-190,-120],[-190,-120,-90,-250],[-90,-250,120,-280],[120,-280,280,-170],[280,-170,330,60],[330,60,280,300],[280,300,130,430],[130,430,0,390],[0,390,0,300],[0,390,-160,420],[-160,420,-230,240],[-230,240,-228,60]],HOLES=[{x:238,z:-60,rx:34,rz:24},{x:-60,z:-300,rx:30,rz:21},{x:170,z:372,rx:36,rz:22}],PAD2={x:17,z:47,r:5.6},DEPOT={x:-46,z:66};
