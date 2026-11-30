/* BDCBD501 v4: the course structure (4 units, 17 scenes, 57 steps), from the skeleton agreed with the owner
   (rtb-inherited-sims/portal/bdc-skeleton). The ONE place that sets units, scenes, steps and their order.
   A scene with built: 'scenes/<folder>/scene.js' is real; the others show their placeholder (ph: what the 3D will show,
   a picture of the current build, the manual picture it is modelled on).
   now: the short line the top bar shows for the step, highlighted (3 to 7 words: what the learner does or the property shown). */
window.V4_COURSE = [
 {
  "id": "structural-details",
  "name": "Structural details",
  "scenes": [
   {
    "id": "properties-of-concrete",
    "name": "Properties of concrete",
    "built": "scenes/props/scene.js",
    "steps": [
     {
      "now": "Strength: squeeze, pull, shear",
      "watch": true,
      "action": "Watch concrete squeezed, pulled and pushed sideways.",
      "controls": [],
      "test": null
     },
     {
      "now": "Tension: steel takes the pull",
      "watch": true,
      "action": "Watch a beam without steel, then with steel inside.",
      "controls": [],
      "test": null
     },
     {
      "now": "Stress and strain: pull a steel bar",
      "watch": true,
      "action": "Watch a steel bar stretch until it breaks.",
      "controls": [],
      "test": null
     },
     {
      "now": "Elastic limit: find the biggest pull",
      "watch": false,
      "action": "Find the biggest pull the bar still springs back from.",
      "controls": [
       "Pull"
      ],
      "test": "Test"
     },
     {
      "now": "Density: weight of each material",
      "watch": true,
      "action": "Watch one cubic metre of each on its scale.",
      "controls": [],
      "test": null
     },
     {
      "now": "Density: order lightest to heaviest",
      "watch": false,
      "action": "Tap the cubes from the lightest to the heaviest.",
      "controls": [
       "Tap in 3D"
      ],
      "test": null
     },
     {
      "now": "Moment of inertia: flat or on edge",
      "watch": true,
      "action": "Watch two beams alike, one flat, one on edge.",
      "controls": [],
      "test": null
     },
     {
      "now": "Moment of inertia: make it stiff enough",
      "watch": false,
      "action": "Change the width and depth until the beam is stiff enough.",
      "controls": [
       "Width",
       "Depth"
      ],
      "test": "Test"
     }
    ]
   },
   {
    "id": "member-sections",
    "name": "Member sections",
    "built": "scenes/sections/scene.js",
    "steps": [
     {
      "now": "Inside a beam: the steel cage",
      "watch": true,
      "action": "Watch the beam split open and show its cage.",
      "controls": [],
      "test": null,
      "ph": {
       "d": "Split section: the front half of the concrete slides away (owner ref 18).",
       "img": "sections",
       "m": "m-16-manual-member-reinforcement-details.jpg"
      }
     },
     {
      "now": "Cross section: b, h, d and cover",
      "watch": true,
      "action": "A cut across shows bars, stirrups and cover.",
      "controls": [],
      "test": null,
      "ph": {
       "d": "Cross section with b, h, d and cover drawn as dimension lines.",
       "img": "geo",
       "m": "m-image29.jpg"
      }
     },
     {
      "now": "Cover: set it, watch d change",
      "watch": false,
      "action": "Set the cover for a beam indoors and watch d change.",
      "controls": [
       "Cover"
      ],
      "test": "Test",
      "ph": {
       "d": "Same section, d updates live.",
       "img": "geo",
       "m": "m-image29.jpg"
      }
     },
     {
      "now": "Bottom bars: same steel, must fit",
      "watch": false,
      "action": "Pick bottom bars that give the same steel and still fit.",
      "controls": [
       "Number of bars",
       "Bar size"
      ],
      "test": "Test",
      "ph": {
       "d": "Bars placed in the section; too many do not fit.",
       "img": "beaminside",
       "m": "m-image31.jpg"
      }
     }
    ]
   },
   {
    "id": "bar-bending-schedule",
    "name": "Bar bending schedule",
    "built": "scenes/bbs/scene.js",
    "steps": [
     {
      "now": "Schedule: one bar, one row",
      "watch": true,
      "action": "Watch one bar lift out, unbend and fill its row.",
      "controls": [],
      "test": null,
      "ph": {
       "d": "Bar B1 leaves the cage, unbends to its cut length, the schedule row fills.",
       "img": "bbs",
       "m": "m-image53.jpg"
      }
     },
     {
      "now": "Schedule: fill the stirrup row",
      "watch": false,
      "action": "Fill the row for the stirrups of this beam.",
      "controls": [
       "Size",
       "Number",
       "Length"
      ],
      "test": "Check",
      "ph": {
       "d": "Schedule table under the cage; one stirrup lifts out.",
       "img": "bbsrow",
       "m": "m-image53.jpg"
      }
     },
     {
      "now": "Schedule: find the wrong row",
      "watch": false,
      "action": "Find the wrong row in this column schedule.",
      "controls": [
       "Tap a row"
      ],
      "test": "Check",
      "ph": {
       "d": "Column cage beside its schedule; tap the row that does not match.",
       "img": "colinside",
       "m": "m-image57.jpg"
      }
     }
    ]
   }
  ]
 },
 {
  "id": "member-connections",
  "name": "Member connections",
  "scenes": [
   {
    "id": "interconnections",
    "name": "Interconnections",
    "built": "scenes/joints/scene.js",
    "steps": [
     {
      "now": "Joints: bars cross inside",
      "watch": true,
      "action": "Watch the bars cross inside each joint.",
      "controls": [],
      "test": null,
      "ph": {
       "d": "The frame builds joint by joint; the cage runs through each joint.",
       "img": "conn",
       "m": "m-image34.jpg"
      }
     },
     {
      "now": "Joints: tap where beam meets column",
      "watch": false,
      "action": "Tap the joint where the beam meets the column.",
      "controls": [
       "Tap in 3D"
      ],
      "test": "Check",
      "ph": {
       "d": "Real frame; joints glow when hovered.",
       "img": "bld",
       "m": "m-image71.jpg"
      }
     }
    ]
   },
   {
    "id": "supports",
    "name": "Supports",
    "built": "scenes/supports/scene.js",
    "steps": [
     {
      "now": "Three supports: roller, pin, fixed",
      "watch": true,
      "action": "Watch the three supports: roller, pin and fixed.",
      "controls": [],
      "test": null,
      "ph": {
       "d": "Each support moves or holds; arrows show what it stops.",
       "img": "supports",
       "m": "m-image30.jpg"
      }
     },
     {
      "now": "Simply supported: pick both ends",
      "watch": false,
      "action": "Make this beam simply supported: pick a support for each end.",
      "controls": [
       "Left end",
       "Right end"
      ],
      "test": "Test",
      "ph": {
       "d": "Beam on two seatings; choose pin, roller or fixed per end.",
       "img": "reactions",
       "m": "m-image83.jpg"
      }
     }
    ]
   },
   {
    "id": "support-reactions",
    "name": "Support reactions",
    "built": "scenes/reactions/scene.js",
    "steps": [
     {
      "now": "Free body diagram: forces only",
      "watch": true,
      "action": "Watch the free body diagram appear.",
      "controls": [],
      "test": null,
      "ph": {
       "d": "The beam lifts out of the site as a line with its loads and reactions.",
       "img": "fbd",
       "m": "m-image89.jpg"
      }
     },
     {
      "now": "Reaction at A: make it 12.5 kN",
      "watch": false,
      "action": "Move the load until A carries 12.5 kN.",
      "controls": [
       "Load",
       "Distance from A"
      ],
      "test": "Test",
      "ph": {
       "d": "Loads lab task: cement pallet on the beam.",
       "img": "loads1",
       "m": "m-image87.jpg"
      }
     },
     {
      "now": "Second load: make reactions equal",
      "watch": false,
      "action": "Make both reactions equal.",
      "controls": [
       "Second load",
       "Distance from A"
      ],
      "test": "Test",
      "ph": {
       "d": "Two loads; find the position that balances.",
       "img": "loads2",
       "m": "m-image90.jpg"
      }
     }
    ]
   }
  ]
 },
 {
  "id": "forces-on-members",
  "name": "Forces on members",
  "scenes": [
   {
    "id": "loads",
    "name": "Loads",
    "built": "scenes/loads/scene.js",
    "steps": [
     {
      "now": "Two kinds: dead load and live load",
      "watch": true,
      "action": "Watch dead load and live load arrive on a floor.",
      "controls": [],
      "test": null,
      "ph": {
       "d": "Slab, screed, tiles and walls; then people and furniture.",
       "img": "deadlive",
       "m": "m-14-manual-dead-live-load-on-slab.jpg"
      }
     },
     {
      "now": "Sort each load: dead or live",
      "watch": false,
      "action": "Put each load on the floor, as dead or as live.",
      "controls": [
       "Finishes",
       "Walls",
       "People",
       "Furniture"
      ],
      "test": "Test",
      "ph": {
       "d": "Gk and Qk grow as you add them.",
       "img": "live",
       "m": "m-image95.jpg"
      }
     }
    ]
   },
   {
    "id": "applying-loads",
    "name": "Applying loads",
    "built": "scenes/applying/scene.js",
    "steps": [
     {
      "now": "Design load: 1.4 Gk plus 1.6 Qk",
      "watch": true,
      "action": "Watch the design load: 1.4 Gk plus 1.6 Qk.",
      "controls": [],
      "test": null,
      "ph": {
       "d": "Two stacks of load blocks merge into one factored load.",
       "img": null,
       "m": "m-image95.jpg"
      }
     },
     {
      "now": "Design load: pick the combination",
      "watch": false,
      "action": "Pick the combination for dead and live load.",
      "controls": [
       "Gk",
       "Qk",
       "Combination"
      ],
      "test": "Test",
      "ph": {
       "d": "Loads lab task: load combinations on the beam.",
       "img": "loads3",
       "m": "m-image95.jpg"
      }
     },
     {
      "now": "Load path: down to the soil",
      "watch": true,
      "action": "Watch the load travel down the building.",
      "controls": [],
      "test": null,
      "ph": {
       "d": "Slab to beam to column to footing to soil, one member at a time.",
       "img": "path",
       "m": "m-15-manual-load-transfer-path.jpg"
      }
     },
     {
      "now": "Load path: storeys the soil can take",
      "watch": false,
      "action": "Add storeys until the soil can take no more.",
      "controls": [
       "Storeys",
       "Floor load"
      ],
      "test": "Test",
      "ph": {
       "d": "Whole building: storeys, beams, columns, footings light in turn.",
       "img": "bldcol",
       "m": "m-image99.jpg"
      }
     }
    ]
   },
   {
    "id": "equilibrium",
    "name": "Equilibrium",
    "built": "scenes/equilibrium/scene.js",
    "steps": [
     {
      "now": "Balance: forces outside and inside",
      "watch": true,
      "action": "Watch outside forces meet the forces inside.",
      "controls": [],
      "test": null,
      "ph": {
       "d": "The beam is cut; internal shear and moment hold each piece.",
       "img": "internal",
       "m": "m-image88.jpg"
      }
     },
     {
      "now": "Balance: set both reactions",
      "watch": false,
      "action": "Set the two reactions so the beam stays still.",
      "controls": [
       "Reaction at A",
       "Reaction at B"
      ],
      "test": "Test",
      "ph": {
       "d": "Sum of up equals sum of down; moments about A.",
       "img": "loadsfail",
       "m": "m-image84.jpg"
      }
     }
    ]
   }
  ]
 },
 {
  "id": "design-rc-elements",
  "name": "Design RC elements",
  "scenes": [
   {
    "id": "internal-forces",
    "name": "Internal forces",
    "built": "scenes/forces/scene.js",
    "steps": [
     {
      "now": "Shear and bending: along the beam",
      "watch": true,
      "action": "Watch shear and bending grow along the beam.",
      "controls": [],
      "test": null,
      "ph": {
       "d": "Shear and moment diagrams draw under the loaded beam.",
       "img": "beamload",
       "m": "m-image104.jpg"
      }
     },
     {
      "now": "Greatest bending: place the load",
      "watch": false,
      "action": "Put the load where the bending is greatest.",
      "controls": [
       "Load position"
      ],
      "test": "Test",
      "ph": {
       "d": "Same beam; peak moment follows the load.",
       "img": "beamload",
       "m": "m-image104.jpg"
      }
     }
    ]
   },
   {
    "id": "design-methods",
    "name": "Design methods",
    "built": "scenes/methods/scene.js",
    "steps": [
     {
      "now": "Two limits: break or sag",
      "watch": true,
      "action": "Watch one beam break and one beam sag.",
      "controls": [],
      "test": null,
      "ph": {
       "d": "Split screen: a beam that breaks (ultimate) and one that sags and cracks (serviceability).",
       "img": null,
       "m": "m-image102.jpg"
      }
     },
     {
      "now": "Two limits: which one is passed",
      "watch": false,
      "action": "Say which limit each beam has passed.",
      "controls": [
       "Ultimate",
       "Serviceability"
      ],
      "test": null,
      "ph": {
       "d": "Cards: bending, shear, deflection, cracking; drop on ultimate or service.",
       "img": null,
       "m": null
      }
     }
    ]
   },
   {
    "id": "serviceability",
    "name": "Serviceability",
    "built": "scenes/service/scene.js",
    "steps": [
     {
      "now": "Too much sag: the ceiling cracks",
      "watch": true,
      "action": "Watch a floor that holds but sags too much.",
      "controls": [],
      "test": null,
      "ph": {
       "d": "Deflection drawn exaggerated, like the tested beam (ref 17).",
       "img": "beamdefl",
       "m": "m-image105.jpg"
      }
     },
     {
      "now": "Sag: change the span and depth",
      "watch": false,
      "action": "Change span and depth until the sag is allowed.",
      "controls": [
       "Span",
       "Depth"
      ],
      "test": "Test",
      "ph": {
       "d": "Slab deflection check, span over depth.",
       "img": "slabdefl",
       "m": "m-image105.jpg"
      }
     }
    ]
   },
   {
    "id": "beam",
    "name": "Beam",
    "built": "scenes/beam/scene.js",
    "steps": [
     {
      "now": "Inside: top bars, stirrups, bottom bars",
      "watch": true,
      "action": "Watch the beam cage: top bars, stirrups, bottom bars.",
      "controls": [],
      "test": null,
      "ph": {
       "d": "Split view of the beam cage (ref 16).",
       "img": "beaminside",
       "m": "m-image106.jpg"
      }
     },
     {
      "now": "Load on: where the beam bends",
      "watch": false,
      "action": "Put the load on and see where the beam bends.",
      "controls": [],
      "test": "Test",
      "ph": {
       "d": "Beam on two piers with its line load.",
       "img": "beamrest",
       "m": "m-image109.jpg"
      }
     },
     {
      "now": "Bending: choose the bottom bars",
      "watch": false,
      "action": "Choose the bottom bars, then test.",
      "controls": [
       "Number of bars",
       "Bar size"
      ],
      "test": "Test",
      "ph": {
       "d": "Bending failure: cover spalls, rusty bars show.",
       "img": "beambend",
       "m": "m-image108.jpg"
      }
     },
     {
      "now": "Shear: choose the stirrups",
      "watch": false,
      "action": "Choose the stirrups, then test.",
      "controls": [
       "Stirrup size",
       "Spacing"
      ],
      "test": "Test",
      "ph": {
       "d": "Shear failure near the support in split view.",
       "img": "beamshear",
       "m": "m-image30.jpg"
      }
     }
    ]
   },
   {
    "id": "slab",
    "name": "Slab",
    "built": "scenes/slab/scene.js",
    "steps": [
     {
      "now": "Spanning: one way or two ways",
      "watch": true,
      "action": "Watch a slab span one way, then two ways.",
      "controls": [],
      "test": null,
      "ph": {
       "d": "Floor slab with people and furniture; load paths to the beams.",
       "img": "slabrest",
       "m": "m-image113.jpg"
      }
     },
     {
      "now": "Design: span, thickness and main bars",
      "watch": false,
      "action": "Pick how it spans, its thickness and the main bars.",
      "controls": [
       "Slab type",
       "Thickness",
       "Main bars"
      ],
      "test": "Test",
      "ph": {
       "d": "One way or two way, thickness, main bar spacing.",
       "img": "slabs1",
       "m": "m-image44.jpg"
      }
     },
     {
      "now": "Distribution bars: set the spacing",
      "watch": false,
      "action": "Space the distribution bars, then test.",
      "controls": [
       "Spacing"
      ],
      "test": "Test",
      "ph": {
       "d": "Distribution bars across the main bars.",
       "img": "slabs2",
       "m": "m-image47.jpg"
      }
     },
     {
      "now": "Too little steel: the slab fails",
      "watch": true,
      "action": "Watch what happens with too little steel.",
      "controls": [],
      "test": null,
      "ph": {
       "d": "Bending failure under the slab in split view.",
       "img": "slabbend",
       "m": "m-17-manual-beam-deflection-photo.jpg"
      }
     }
    ]
   },
   {
    "id": "detailing",
    "name": "Detailing",
    "built": "scenes/detailing/scene.js",
    "steps": [
     {
      "now": "Slab bars: laid, tied, poured",
      "watch": true,
      "action": "Watch the slab bars laid, tied and hidden by the pour.",
      "controls": [],
      "test": null,
      "ph": {
       "d": "Slab mat on its deck: cover blocks, main bars, distribution bars, bent up bars, a lap.",
       "img": "colinside",
       "m": "m-image113.jpg"
      }
     },
     {
      "now": "Bar layout: direction and lap",
      "watch": false,
      "action": "Lay the main bars and set the lap, then test.",
      "controls": [
       "Main bars along",
       "Lap"
      ],
      "test": "Test",
      "ph": {
       "d": "Main bars the long way or a short lap: the slab cracks where no bar holds it.",
       "img": "collinks",
       "m": "m-image48.jpg"
      }
     }
    ]
   },
   {
    "id": "column",
    "name": "Column",
    "built": "scenes/column/scene.js",
    "steps": [
     {
      "now": "Load: floors above push down",
      "watch": true,
      "action": "Watch the floors above push down on the column.",
      "controls": [],
      "test": null,
      "ph": {
       "d": "Ground floor column in its frame, footing in the ground.",
       "img": "colrest",
       "m": "m-image120.jpg"
      }
     },
     {
      "now": "Load: add storeys to the limit",
      "watch": false,
      "action": "Add storeys until the column can take no more.",
      "controls": [
       "Storeys",
       "Gk per storey",
       "Qk per storey"
      ],
      "test": "Test",
      "ph": {
       "d": "Storeys, dead and imposed load per storey.",
       "img": "colrest",
       "m": "m-image128.jpg"
      }
     },
     {
      "now": "Steel bars: enough to carry Pu",
      "watch": false,
      "action": "Change the bars until the column carries Pu.",
      "controls": [
       "Number of bars",
       "Bar size"
      ],
      "test": "Test",
      "ph": {
       "d": "Bars seen inside the concrete.",
       "img": "colbars",
       "m": "m-image121.jpg"
      }
     },
     {
      "now": "Too much load: the column crushes",
      "watch": true,
      "action": "Watch the column crush.",
      "controls": [],
      "test": null,
      "ph": {
       "d": "Crushing with spalled cover and rubble.",
       "img": "colcrush",
       "m": "m-image125.jpg"
      }
     },
     {
      "now": "Stirrups: spacing and hooks",
      "watch": false,
      "action": "Space the stirrups and pick the hook, then test.",
      "controls": [
       "Spacing in the middle",
       "Spacing at the ends",
       "Hook"
      ],
      "test": "Test",
      "ph": {
       "d": "Stirrups too far apart: the bars bow out.",
       "img": "collinks",
       "m": "m-image121.jpg"
      }
     },
     {
      "now": "Slender column: it bows sideways",
      "watch": false,
      "action": "Make the column slender, then test.",
      "controls": [
       "Height",
       "Size"
      ],
      "test": "Test",
      "ph": {
       "d": "Slender column bows.",
       "img": "colslender",
       "m": "m-image124.jpg"
      }
     }
    ]
   },
   {
    "id": "isolated-footing",
    "name": "Isolated footing",
    "built": "scenes/footing/scene.js",
    "steps": [
     {
      "now": "Bearing: load spreads into the soil",
      "watch": true,
      "action": "Watch the column load spread into the soil.",
      "controls": [],
      "test": null,
      "ph": {
       "d": "Footing in a real excavation; soil pressure under the pad.",
       "img": "footsoil",
       "m": "m-image72.jpg"
      }
     },
     {
      "now": "Bearing: width the soil can carry",
      "watch": false,
      "action": "Change the width until the soil can carry the load.",
      "controls": [
       "Footing width"
      ],
      "test": "Test",
      "ph": {
       "d": "Footing width with the green target on its edges.",
       "img": "foot1",
       "m": "m-image137.jpg"
      }
     },
     {
      "now": "Punching: set the thickness",
      "watch": false,
      "action": "Change the thickness, then test.",
      "controls": [
       "Thickness"
      ],
      "test": "Test",
      "ph": {
       "d": "Pad thickness; punching and shear.",
       "img": "foot2",
       "m": "m-image37.jpg"
      }
     },
     {
      "now": "Bottom bars: size and spacing",
      "watch": false,
      "action": "Set the bottom bars, then test.",
      "controls": [
       "Bar size",
       "Spacing"
      ],
      "test": "Test",
      "ph": {
       "d": "Bottom mat seen inside the pad.",
       "img": "foot3",
       "m": "m-image58.jpg"
      }
     },
     {
      "now": "Bearing failure: too small a footing",
      "watch": true,
      "action": "Watch the soil fail under a footing that is too small.",
      "controls": [],
      "test": null,
      "ph": {
       "d": "Bearing failure: soil wedge, heave and cracks beside the pad.",
       "img": "footfail",
       "m": "m-10-manual-footing-in-ground-photo.jpg"
      }
     }
    ]
   }
  ]
 }
];
