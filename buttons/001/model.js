/* No.001 ブラウンマーブル
   表の見た目は、手で傾けて撮った動画のコマを重ねて作ったもの。
   front.jpg = 光っていないときの色、flash.jpg = 光ったときの色、
   facet.png = B:どれだけ光るか / G:上下 / R:左右 …その場所が「どの傾きで光ったか」。
   カメラと光は動画と同じく見る側に固定なので、ボタンを傾けると動画と同じ場所が同じ順に光る。 */
(() => {
const TEX = { front: 'front.jpg', flash: 'flash.jpg', facet: 'facet.png', back: 'back.jpg' };

function videoMat(base, flash, facet) {
  const m = new THREE.MeshPhysicalMaterial({
    map: base, color: new THREE.Color(.46, .44, .42), roughness: .5, metalness: 0,
    clearcoat: 1, clearcoatRoughness: .06, envMapIntensity: .36,
    emissive: 0xffffff, emissiveMap: base, emissiveIntensity: .72
  });
  const uMV = { value: new THREE.Matrix3() };
  m.userData.uMV = uMV;
  m.onBeforeCompile = (sh) => {
    sh.uniforms.flashMap = { value: flash };
    sh.uniforms.facetMap = { value: facet };
    sh.uniforms.uMV = uMV;
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform sampler2D flashMap;\nuniform sampler2D facetMap;\nuniform mat3 uMV;')
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
      {
        vec3 fc = texture2D(flashMap, vUv).rgb;          // 光ったときの色
        vec3 bc = texture2D(map, vUv).rgb;
        vec4 ft = texture2D(facetMap, vUv);
        float strength = ft.b;
        vec2 n = (vec2(ft.r, ft.g) - .5) * .7;          // この場所が光る傾き（ボタンから見たカメラの向き）
        vec3 V = normalize(transpose(uMV) * normalize(vViewPosition));
        // 動画の光＋少しずらした2つの光：どの向きでもどこかが光る
        float resp = 0.0;
        vec2 d;
        d = V.xy - n;                       resp += exp(-dot(d, d) / .0065);
        d = V.xy - n - vec2(-.42, .30);     resp += .55 * exp(-dot(d, d) / .0090);
        d = V.xy - n - vec2(.38, -.34);     resp += .40 * exp(-dot(d, d) / .0090);
        vec3 lift = max(fc - bc, vec3(0.0));
        // 光った色へ。強く光る場所ほど少し明るめに
        totalEmissiveRadiance += lift * resp * (1.0 + 1.9 * strength);
        // 樹脂の色を少しだけ濃く（写真より白っぽく見えないように）
        float lum = dot(totalEmissiveRadiance, vec3(.3, .55, .15));
        totalEmissiveRadiance = max(mix(vec3(lum), totalEmissiveRadiance, 1.18), 0.0);
        // 深く傾けたときの銅色のにじみ（動画の横から見たときの光）
        float graze = smoothstep(.35, .95, length(V.xy));
        totalEmissiveRadiance += fc * vec3(1.0, .6, .34) * graze * (0.35 + 1.3 * strength) * 0.9;
      }`);
  };
  return m;
}

function buildA() {
  const grp = new THREE.Group();
  const FZ = .06, EZ = -.05, DOME = .2;
  // 表はほんの少しふくらみ、ふちでなめらかに落ちる
  const frontZ = (x, y) => { const r = Math.hypot(x, y); const t = Math.max(0, (r - .88) / .12); return FZ + .022 * (1 - r * r) - .04 * t * t; };
  const domeZ = (x, y) => { const r = Math.min(1, Math.hypot(x, y)); return EZ - DOME * Math.pow(1 - r * r, .85); };
  // 裏：横に彫った溝と、真ん中の小さな橋（下に糸のトンネル）
  const CH = { cx: 0, cy: .04, ang: .061, w: .21, d: .1 };
  const backZ = (x, y) => {
    const z = domeZ(x, y), dx = x - CH.cx, dy = y - CH.cy;
    const v = -dx * Math.sin(CH.ang) + dy * Math.cos(CH.ang), hw = CH.w / 2, av = Math.abs(v);
    const edge = Math.min(1, Math.max(0, (hw - av) / .03));
    const cut = CH.d * edge * edge * (3 - 2 * edge) * (1 - .35 * Math.pow(Math.min(1, av / hw), 2));
    return z + Math.min(cut, EZ - z);
  };
  const back = photoMat(tex(TEX.back), { roughness: .3, clearcoat: .9 });
  const fm = videoMat(tex(TEX.front), tex(TEX.flash), loader.load(TEX.facet));
  const frontMesh = new THREE.Mesh(cap(1, 64, 200, frontZ, 1, false), fm);
  frontMesh.onBeforeRender = (r, s, cam) => { fm.userData.uMV.value.setFromMatrix4(new THREE.Matrix4().multiplyMatrices(cam.matrixWorldInverse, frontMesh.matrixWorld)); };
  grp.add(frontMesh);
  grp.add(new THREE.Mesh(cap(1, 96, 260, backZ, -1, true), back));
  grp.add(new THREE.Mesh(rim(1, FZ - .04, EZ, 200), new THREE.MeshPhysicalMaterial({ color: 0x3a160b, roughness: .3, clearcoat: .8, clearcoatRoughness: .12, envMapIntensity: .45 })));
  const hw = CH.w / 2 + .03, H = CH.d;
  const br = new THREE.Shape();
  br.moveTo(-hw, 0); br.lineTo(-hw, H); br.lineTo(hw, H); br.lineTo(hw, 0);
  br.lineTo(hw - .05, 0); br.lineTo(hw - .05, H * .4); br.quadraticCurveTo(0, H * .8, -hw + .05, H * .4); br.lineTo(-hw + .05, 0); br.closePath();
  const bg = new THREE.ExtrudeGeometry(br, { depth: .3, bevelEnabled: true, bevelThickness: .012, bevelSize: .012, bevelSegments: 3, curveSegments: 8 });
  bg.rotateX(-Math.PI / 2); bg.translate(0, -.15, 0); bg.rotateZ(CH.ang - Math.PI / 2);
  bg.translate(CH.cx, CH.cy, domeZ(CH.cx, CH.cy) + CH.d);
  const bp = bg.attributes.position, buv = bg.attributes.uv;
  for (let i = 0; i < bp.count; i++) buv.setXY(i, -bp.getX(i) / 2 + .5, bp.getY(i) / 2 + .5);
  grp.add(new THREE.Mesh(bg, photoMat(tex(TEX.back), { roughness: .3, clearcoat: .9 })));
  return grp;
}
viewer(document.getElementById('cv'), buildA, 'v');
})();
