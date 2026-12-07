// CAD coordinates are kept in millimetres. All meshes are centered locally,
// then placed using their original assembly positions from the supplied STLs.
export const unitScale = 0.01;
export const beltLinkCount = 25; // The supplied conveyor package specifies 25 flights.
export const beltPinCount = 24; // The supplied conveyor package specifies 24 pins.

export const beltPath = {
  leftX: 40,
  rightX: 183.747,
  // Reflected CAD Y places the upper physical run at the lower CAD arc.
  centerY: 20,
  radius: 32,
  width: 60
};

export const partGroups = {
  structure: [
    { file: "Left_Frame.stl", center: [111.874, 33, -39.5], color: "purple" },
    { file: "Right_Frame.stl", center: [111.874, 33, 31.5], color: "purple" },
    { file: "Conveyor_Guide_frame_connector.stl", center: [111.874, 1.7, -4], color: "purple" },
    { file: "Frame_Connecting_Rod_1.stl", center: [17, 65, -4], color: "purple" },
    { file: "Frame_Connecting_Rod_1.stl", center: [207, 65, -4], color: "purple" },
    { file: "Gearbox_Rest.stl", center: [40, 69.976, -84.5], color: "purple" }
  ],
  gearbox: [
    { file: "gearbox/front_cover.stl", center: [40, 3.951, 23.5], color: "purple" },
    { file: "gearbox/rear_cover.stl", center: [40, 3.951, -23], color: "purple" },
    { file: "gearbox/stepper_and_lower_gear_mount.stl", center: [40, 3.951, 1.6], color: "purple" },
    { file: "gearbox/36_tooth_spur_gear_w_shaft_adapter.stl", center: [40, 20, 32.5], color: "graphite" },
    { file: "gearbox/12_tooth_spur_gear.stl", center: [40, -16.049, 30], color: "graphite" }
  ],
  transmission: [
    { file: "Gearbox_Output_Shaft.stl", center: [40, 19.872, -24], color: "graphite" },
    { file: "Tail_Shaft.stl", center: [183.747, 20, -4], color: "graphite" },
    { file: "conveyor_shaft_key.stl", center: [40, 27.2, -28.5], color: "graphite" },
    { file: "Retainer_Cap_1.stl", name: "Retentor oculto · lado da gearbox", center: [40, 20, -49], color: "graphite" },
    { file: "Retainer_Cap_1.stl", center: [40, 20, 41], color: "graphite" },
    { file: "Retainer_Cap_1.stl", center: [183.747, 20, 41], color: "graphite" },
    { file: "front_shaft_keyed_spacer_1_of_2.stl", center: [40, 20, -36], color: "graphite" },
    { file: "front_shaft_keyed_spacer_1_of_2.stl", center: [40, 20, 28], color: "graphite" },
    { file: "front_shaft_keyed_middle_spacer.stl", center: [40, 20, -4], color: "graphite" },
    { file: "rear_shaft_spacer_unkeyed_1_of_2.stl", center: [183.747, 20, -36], color: "graphite" },
    { file: "rear_shaft_spacer_unkeyed_1_of_2.stl", center: [183.747, 20, 28], color: "graphite" },
    { file: "rear_shaft_spacer_unkeyed_middle_1_of_1.stl", center: [183.747, 20, -4], color: "graphite" },
    { file: "Shaft_Sprocket_1.stl", center: [40, 20, -26], color: "graphite" },
    { file: "Shaft_Sprocket_1.stl", center: [40, 20, 18], color: "graphite" },
    { file: "Shaft_Sprocket_1.stl", center: [183.747, 20, -26], color: "graphite" },
    { file: "Shaft_Sprocket_1.stl", center: [183.747, 20, 18], color: "graphite" }
  ]
};

export const colorPalette = {
  purple: 0x7a3eb1,
  graphite: 0x222222,
  black: 0x17191d,
  red: 0xe3424f,
  white: 0xf2f0ec
};
