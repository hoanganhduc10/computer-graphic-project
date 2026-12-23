/**
 * phuoc/targetShader.js
 * Custom GLSL Shader cho vòng sáng mục tiêu lan tỏa trên sàn quán cafe.
 * Hỗ trợ 2 chế độ:
 *  - Điểm dừng phục vụ (uInnerRadius = 0): vòng sóng lan tỏa + tia quét radar xoay.
 *  - Vòng hào quang quanh chân bàn tròn (uInnerRadius > 0): sáng viền ngoài khối chân bàn đặc.
 * Tối ưu hiệu năng GPU tích hợp Intel UHD 620 (chỉ 1 quad / 1 draw call, không tạo lại geometry).
 */

import * as DefaultTHREE from 'three';

const VERTEX_SHADER = /* glsl */ `
  varying vec2 vUv;

  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const FRAGMENT_SHADER = /* glsl */ `
  precision mediump float;

  uniform float uTime;
  uniform vec3 uColor;
  uniform vec3 uServingColor;
  uniform float uServingMix;
  uniform float uInnerRadius;
  uniform float uOpacity;
  uniform float uWaveSpeed;

  varying vec2 vUv;

  void main() {
    vec2 p = (vUv - vec2(0.5)) * 2.0; // [-1, 1]
    float dist = length(p);

    // Loại bỏ pixel ngoài hình tròn và bên trong phần lõi bị che bởi chân bàn đặc
    if (dist > 1.0 || dist < uInnerRadius) discard;

    // Chuẩn hóa khoảng cách trong vùng vòng sáng [0..1]
    float span = max(0.001, 1.0 - uInnerRadius);
    float normDist = (dist - uInnerRadius) / span;

    // 1. Sóng tròn lan tỏa ra ngoài theo thời gian
    float wavePhase = normDist * 14.0 - uTime * uWaveSpeed;
    float ripple = sin(wavePhase) * 0.5 + 0.5;
    float rippleRing = smoothstep(0.62, 0.96, ripple);

    // 2. Viền ngoài sắc nét (nhấp nháy nhẹ)
    float outerPulse = 0.85 + 0.15 * sin(uTime * 4.0);
    float outerBorder = smoothstep(0.84, 0.93, normDist) * (1.0 - smoothstep(0.95, 1.0, normDist));

    // 3. Tia quét radar xoay tròn quanh tâm
    float angle = atan(p.y, p.x);
    float sweepAngle = mod(angle - uTime * 2.4, 6.2831853);
    float sweep = smoothstep(0.0, 1.4, sweepAngle) * (1.0 - smoothstep(1.4, 2.2, sweepAngle));

    // 4. Lõi sáng dịu ở tâm (chỉ bật khi uInnerRadius gần 0)
    float coreMask = step(uInnerRadius, 0.05);
    float coreGlow = coreMask * (1.0 - smoothstep(0.0, 0.32, dist)) * (0.55 + 0.25 * sin(uTime * 5.0));

    // 5. Làm mờ mềm ở 2 mép trong & ngoài
    float innerFade = uInnerRadius > 0.01 ? smoothstep(0.0, 0.12, normDist) : 1.0;
    float outerFade = 1.0 - smoothstep(0.75, 1.0, normDist);

    float intensity = (rippleRing * 0.72 + sweep * 0.28 + coreGlow) * innerFade * outerFade;
    intensity += outerBorder * outerPulse * 0.95;

    // Chuyển màu mượt giữa trạng thái "đang tới" (cyan) và "đang phục vụ" (vàng ấm)
    vec3 baseColor = mix(uColor, uServingColor, clamp(uServingMix, 0.0, 1.0));
    vec3 finalColor = mix(baseColor, vec3(1.0), clamp(outerBorder * 0.5 + coreGlow * 0.4, 0.0, 0.6));

    float alpha = clamp(intensity * uOpacity, 0.0, 0.95);
    if (alpha < 0.01) discard;

    gl_FragColor = vec4(finalColor, alpha);
  }
`;

/**
 * Tạo vòng sáng mục tiêu sử dụng Custom GLSL Shader.
 * @param {typeof import('three')} [THREE] - Có thể bỏ qua để dùng module 'three' mặc định
 * @param {object|number} [options] - Cấu hình hoặc mã màu hex (giữ tương thích ngược)
 * @param {number} [legacyRadius] - Bán kính (giữ tương thích ngược với chữ ký cũ)
 */
export function createTargetRing(THREE = DefaultTHREE, options = {}, legacyRadius = 1.35) {
  const opts =
    typeof options === 'number'
      ? { colorHex: options, radius: legacyRadius }
      : options || {};

  const {
    colorHex = 0x00f5d4,
    servingColorHex = 0xffcf56,
    radius = 1.35,
    innerRadius = 0.0,
    opacity = 0.9,
    waveSpeed = 5.2,
    floorY = 0.01,
    yOffset = 0.03,
  } = opts;

  const uniforms = {
    uTime: { value: 0 },
    uColor: { value: new THREE.Color(colorHex) },
    uServingColor: { value: new THREE.Color(servingColorHex) },
    uServingMix: { value: 0.0 },
    uInnerRadius: { value: innerRadius },
    uOpacity: { value: opacity },
    uWaveSpeed: { value: waveSpeed },
  };

  // Dùng PlaneGeometry kích thước chuẩn 2x2 rồi scale theo radius -> không bao giờ phải tạo lại geometry
  const geometry = new THREE.PlaneGeometry(2, 2);
  const material = new THREE.ShaderMaterial({
    uniforms,
    vertexShader: VERTEX_SHADER,
    fragmentShader: FRAGMENT_SHADER,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
  });

  const mesh = new THREE.Mesh(geometry, material);
  mesh.name = 'PhuocTargetShaderRing';
  mesh.rotation.x = -Math.PI / 2;
  mesh.scale.set(radius, radius, 1);
  mesh.position.y = floorY + yOffset;
  mesh.renderOrder = 2;
  mesh.visible = false;

  let targetServingMix = 0.0;

  return {
    mesh,
    uniforms,

    update(elapsedTime, deltaTime = 0.016) {
      uniforms.uTime.value = elapsedTime;
      const lerpRate = Math.min(1, deltaTime * 6.0);
      uniforms.uServingMix.value += (targetServingMix - uniforms.uServingMix.value) * lerpRate;
    },

    showAt(x, z, config = {}) {
      const r = config.radius ?? radius;
      const y = (config.floorY ?? floorY) + (config.yOffset ?? yOffset);
      mesh.scale.set(r, r, 1);
      mesh.position.set(x, y, z);

      if (config.innerRadius !== undefined) {
        uniforms.uInnerRadius.value = config.innerRadius;
      }
      if (config.colorHex !== undefined) {
        uniforms.uColor.value.setHex(config.colorHex);
      }
      if (config.serving !== undefined) {
        targetServingMix = config.serving ? 1.0 : 0.0;
        uniforms.uServingMix.value = targetServingMix;
      }
      mesh.visible = true;
    },

    setServing(isServing) {
      targetServingMix = isServing ? 1.0 : 0.0;
    },

    hide() {
      mesh.visible = false;
      targetServingMix = 0.0;
      uniforms.uServingMix.value = 0.0;
    },

    dispose() {
      geometry.dispose();
      material.dispose();
    },
  };
}
