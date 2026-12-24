/* v1.587 — Le plan de régression du masque bicolore, pour checks.cjs et essai.mjs : le fort des captures, 1322 × 1190 px, sept portes
   (quatre horizontales, trois verticales dont deux à double battant), six espaces clos et un perron dehors. Dessiné par le calcul. */
const W=1322,H=1190;
const PORTES=[[393,463,434,484],[861,463,904,484],[393,597,434,618],[861,597,904,618],[703,352,724,392],[911,501,932,582],[1045,501,1066,582]];
const dans=(x,y,[a,b,c,d])=>x>=a&&y>=b&&x<c&&y<d,rond=(x,y,a,b,r)=>Math.hypot(x+.5-a,y+.5-b)<r;
const VIDES=[[236,484,911,597],[585,597,718,880],[932,484,1045,597],[378,330,445,463],[445,340,703,408],[850,340,916,463],[724,340,850,408],[378,618,445,760],[445,675,520,850],[782,675,850,850],[850,618,916,740]];
const vide=(x,y)=>VIDES.some(r=>dans(x,y,r))||rond(x,y,236,540.5,56.5)||(rond(x,y,640,540,330)&&y<340&&((x>=378&&x<645)||(x>=724&&x<900)));
const mur=(x,y)=>!vide(x,y)&&(rond(x,y,640,535,425)||dans(x,y,[640,275,1066,806])||rond(x,y,236,540.5,125));
// Le trait de 8 px, au milieu de la porte, d'un jambage à l'autre.
const bande=(v,a,b)=>v>=Math.round((a+b)/2)-4&&v<Math.round((a+b)/2)+4,trait=(x,y,[a,b,c,d])=>c-a>=d-b?bande(y,b,d):bande(x,a,c);
/* Les pixels, RVBA : « bicolore », les portes en orange ; sinon le masque d'avant, tout en magenta, les traits sous les portes. */
function plan(bicolore){const px=new Uint8ClampedArray(W*H*4);
 for(let y=0,k=0;y<H;y++)for(let x=0;x<W;x++,k+=4){const p=PORTES.find(r=>dans(x,y,r)),c=p?bicolore?[255,102,0]:trait(x,y,p)?[255,0,255]:[96,112,80]:mur(x,y)?[255,0,255]:[96,112,80];
  px[k]=c[0];px[k+1]=c[1];px[k+2]=c[2];px[k+3]=255}
 return px}
// Un point de chaque espace, et un du perron.
const ESPACES={couloir:[640,540],vestibule:[988,540],nordOuest:[411,400],nordEst:[880,380],sudOuest:[411,700],sudEst:[880,700],perron:[1120,540]};
module.exports={W,H,PORTES,ESPACES,plan};
