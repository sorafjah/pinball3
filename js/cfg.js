// 調整値はここにまとめる（単位：盤の よこはば 10、球の半径 .32）
export const VERSION = '2026-12-29b';
export const CFG = {
  ball: { r: .32, max: 27 },
  gravity: 11.5,          // 盤のかたむき。大きいほど 球が重く速く落ちる
  drag: .05,              // ころがりの抵抗（1秒あたりの割合）
  step: 1 / 960,          // 物理のきざみ。球は1きざみで .03 しか動かないので すり抜けない
  flip: { len: 2.0, r0: .27, r1: .17, rest: -.50, up: .54, wUp: 17, wDown: 9, e: .38, eMove: .08 },
  launch: { min: 19.5, max: 25, time: .85, pull: 1.95 } /* pull＝ばねが下がる深さ */,
  bumper: { r: .74, kick: 11.5 },
  sling: { kick: 8.5, min: 2.2 },
  aim: { deg: 4, litDeg: 8 },    // ねらいの手助け（この角度までなら 的のほうへ そっと寄せる）
  save: { start: 7, multi: 6 }, // 球が落ちても 打ちなおせる秒数（はじめ・3つの球のとき）
  turtleMax: 2, gift: 4,         // カメの数の上限・うずしお何回で1ぴき ふえるか
  puff: { r: [.46, .6, .76], y: 7.05, swing: 1.25, period: 8, kick: 7.5, rest: 9 }, // まんなかのハリセンボン
  balls: 3,
  easy: { speed: .74, turtle: 2, balls: 3 },
  normal: { speed: 1, turtle: 1, balls: 3 },
  deeper: .04,            // 深くなるごとに 少し速くなる
  need: { jelly: 6, jellyUp: 4, shell: 4, whale: 1 },
  score: { jelly: 100, sling: 10, shell: 300, bank: 1000, whale: 1000, spin: 20, vortex: 500, chest: 100, treasure: 5000, lane: 50, puff: 200, burst: 1500 },
  contTime: 10,
};
