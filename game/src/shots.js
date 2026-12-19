// shots.js — deterministic screenshot scenes. Each one drops Postie into a
// real moment of the mail run (same flight model, same renderer, fixed
// clock) so the cover and dossier shots show the game exactly as it plays.

const deg = (d) => (d * Math.PI) / 180;

export const SHOT_SCENES = {
  // Cover: dawn, banking over Gullwing coast toward the glowing dawn ring,
  // harbour town and lighthouse beyond, full HUD and lit panel.
  cover(game) {
    place(game, {
      x: 430, z: -120, alt: 222, heading: deg(63), pitch: 0.07, roll: 0.42,
      speed: 47, throttle: 0.82, gearDown: false, dayT: 0.03,
      missionIndex: 0, objectiveIndex: 1, score: 150, fuel: 96,
    });
  },
  // Dusk final approach to Ember Field: gear and flaps out, runway lights
  // lit, volcano island ahead.
  approach(game) {
    place(game, {
      x: 4080, z: 1980, alt: 168, heading: deg(60), pitch: -0.045, roll: -0.14,
      speed: 35, throttle: 0.38, gearDown: true, flaps: 1, dayT: 0.7,
      missionIndex: 2, objectiveIndex: 1, score: 2050, fuel: 58,
    });
  },
  // Cockpit view threading the harbour rings over the lit town.
  rings(game) {
    place(game, {
      x: 1720, z: -1460, alt: 268, heading: deg(80), pitch: 0.02, roll: -0.3,
      speed: 49, throttle: 0.78, gearDown: false, dayT: 0.2, view: 'cockpit',
      missionIndex: 1, objectiveIndex: 1, score: 750, fuel: 88,
    });
  },
  // Night mail: home on the runway lights, moon up, panel glowing.
  night(game) {
    place(game, {
      x: -820, z: 300, alt: 88, heading: deg(82), pitch: -0.04, roll: 0.1,
      speed: 34, throttle: 0.34, gearDown: true, flaps: 1, dayT: 0.96,
      missionIndex: 4, objectiveIndex: 1, score: 4475, fuel: 31,
    });
  },
};

function place(game, setup) {
  const f = game.flight;
  Object.assign(f, {
    x: setup.x, z: setup.z, alt: setup.alt, heading: setup.heading,
    pitch: setup.pitch ?? 0, roll: setup.roll ?? 0, speed: setup.speed,
    throttle: setup.throttle, gearDown: setup.gearDown ?? true,
    flaps: setup.flaps ?? 0, fuel: setup.fuel ?? 100,
    damage: setup.damage ?? 0, onGround: false, stalled: false,
    engineOn: true, brake: false, vs: Math.sin(setup.pitch ?? 0) * setup.speed,
  });
  game.missionIndex = setup.missionIndex;
  game.objectiveIndex = setup.objectiveIndex;
  game.score = setup.score;
  game.dayT = setup.dayT;
  game.dayTarget = setup.dayT;
  game.view = setup.view ?? 'chase';
  game.mode = 'flying';
  game.camPitch = f.pitch;
  game.time = 12.5; // fixed clock: same sun, same ring pulse, every render
}
