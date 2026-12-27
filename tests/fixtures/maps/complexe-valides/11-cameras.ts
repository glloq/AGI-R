// Complexe, validated by greg (docs/178): the three cameras of the hall (orientable, ball, dome).
import { HEIGHT, type ComplexePart } from '../../../../src/content/maps/complexe/commun';

export default {
  entities: ({ put }) => {
    // A camera on its mount (CM-1), high on the south wall: it sweeps the hall and follows R-01.
    put('security-camera', 'accueil-camera', 'Caméra de l’accueil', [3.8, 6.775], {
      position: [3.8, 2.3, 6.775], yaw: 2,
      mechanism: { type: 'security-camera', range: 6, halfAngle: 0.35, yaw: -0.3, pitch: 0.55, sweep: 0.7, period: 10, track: true, cone: false, tilt: 0.35, coneColor: 'amber' },
    });
    // The two other camera styles (CAMERAS-2): a ball camera high on the north wall, looking south
    // over the table, and a dome turning under the ceiling above the way to the doors.
    put('kit:ball-camera', 'accueil-camera-boule', 'Caméra boule de l’accueil', [2.6, 0.155], {
      position: [2.6, 2.3, 0.155],
      mechanism: { type: 'security-camera', range: 5, halfAngle: 0.35, yaw: 0.3, pitch: 0.6, sweep: 0.6, period: 9, track: true, cone: false, tilt: 0.35, coneColor: 'green' },
    });
    put('kit:ptz-dome', 'accueil-camera-dome', 'Dôme tournant de l’accueil', [6.6, 3.2], {
      position: [6.6, HEIGHT - 0.08, 3.2],
      mechanism: { type: 'security-camera', range: 5, halfAngle: 0.4, yaw: 0, pitch: 0.7, sweep: 1.4, period: 12, track: true, cone: false, coneColor: 'blue' },
    });
  },
} satisfies ComplexePart;
