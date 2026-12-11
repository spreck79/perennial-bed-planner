// The example garden ("See an example"): one border designed by hand, plant by plant, so it loads the same
// every time on every screen. Nothing here is worked out by the automatic layout. Everything is in bed feet,
// measured from the bottom left corner: x runs left to right, y runs from the front edge (0) to the back (7).
//
// The idea: a 22 ft border seen from the lawn, with an old tree at the right end and a birdbath in the middle.
//   - Light follows the tree: shade under it, part shade around the birdbath, full sun at the left end.
//   - Tall plants stand along the back, middle-height plants in front of them, low edging plants along the front.
//   - Plants go in groups of 3, 5 or 7. Purple, pink and blue run through the whole bed, and gold comes back
//     again and again (daffodils in April, black-eyed Susans in summer, goldenrod in fall).
//   - Three stepping stones lead from the lawn to the birdbath, with low plants on both sides.
//   - Spring bulbs and Virginia bluebells sit between later plants that cover their fading leaves.
//   - Something is in bloom every month from April to October, and most of the plants are Michigan natives.
// Every plant stands in light it likes and keeps the planner's own spacing, so there is nothing to check.
window.EXAMPLE_GARDEN = {
  name: "Birdbath Border",
  // the outline's 10 handles, as the outline editor keeps them (the planner smooths them into the curve)
  freeCtrl: [[0, 2.5], [4.5, 1.5], [9.5, 0], [13.5, 0], [18, 1], [22, 2.5], [22, 6.5], [18, 7], [4, 7], [0, 6.5]],
  objects: [
    { t: "tree", x: 19, y: 5.4, w: 9, h: 9, rot: 0 },                 // the old tree; its canopy is 9 ft wide
    { t: "birdbath", x: 12.6, y: 4.4, w: 2, h: 2, rot: 0 },           // the focal point
    { t: "stone", x: 10.6, y: 0.8, w: 1.25, h: 1.25, rot: 0 },        // three stones from the lawn to the birdbath
    { t: "stone", x: 10.9, y: 2.1, w: 1.25, h: 1.25, rot: 0 },
    { t: "stone", x: 11.6, y: 3.2, w: 1.25, h: 1.25, rot: 0 }
  ],
  // The light, as a picture of the bed in half-foot squares: back row first, front row last, left to right.
  // f = full sun, p = part shade (the tree's shadow passes over for part of the day), s = shade (under its canopy).
  light: [
    "ffffffffffffffffffpppppppppppsssssssssssssss",
    "ffffffffffffffffffpppppppppppsssssssssssssss",
    "ffffffffffffffffffpppppppppppsssssssssssssss",
    "ffffffffffffffffffpppppppppppsssssssssssssss",
    "ffffffffffffffffffpppppppppppsssssssssssssss",
    "ffffffffffffffffffpppppppppppsssssssssssssss",
    "ffffffffffffffffffppppppppppppssssssssssssss",
    "ffffffffffffffffffppppppppppppssssssssssssss",
    "ffffffffffffffffffpppppppppppppsssssssssssss",
    "ffffffffffffffffffffppppppppppppssssssssssss",
    "ffffffffffffffffffffpppppppppppppssssssssssp",
    "ffffffffffffffffffffpppppppppppppppssssssppp",
    "ffffffffffffffffffffpppppppppppppppppppppppp",
    "ffffffffffffffffffffpppppppppppppppppppppppp"
  ],
  // every plant: [plant id, x, y]
  plants: [
    // ---- back row, left to right ----
    ["newengland", 1.6, 5.4], ["newengland", 3.5, 5.9], ["newengland", 5.5, 6.05],     // New England asters: purple in September and October
    ["liatris", 7.3, 6.25], ["liatris", 8.55, 6.35], ["liatris", 8, 5.35],             // blazing star spikes in July and August
    ["culvers", 10, 6.25], ["culvers", 11.8, 6.35], ["culvers", 13.65, 6.4],           // white Culver's root behind the birdbath
    ["ostrich", 20.7, 5.05],                                                           // one big ostrich fern beside the tree

    // ---- full sun, middle: coneflowers in a ribbon, little bluestem grass repeated between them ----
    ["bluestem", 1, 3.9], ["coneflower", 2.7, 4], ["coneflower", 4.2, 4.5], ["bluestem", 5.9, 4.5],
    ["coneflower", 5, 3.2], ["coneflower", 6.45, 3.25], ["coneflower", 7.25, 4.35], ["bluestem", 8.1, 3.3],
    ["rudbeckia", 6.35, 1.9], ["rudbeckia", 7.8, 1.95], ["rudbeckia", 9.15, 2.4],      // black-eyed Susans: the summer gold

    // ---- full sun, front edge ----
    ["prairiesmoke", 1.4, 2.8], ["prairiesmoke", 2.3, 2.55], ["prairiesmoke", 3.2, 2.3], ["prairiesmoke", 4.1, 2.05], ["prairiesmoke", 5, 1.8],
    ["harebell", 7.1, 1.05], ["harebell", 8, 0.8], ["harebell", 9.35, 0.5], ["harebell", 8.75, 1.3], ["harebell", 9.65, 1.4],

    // ---- spring bulbs between the summer plants, which hide the leaves as they fade ----
    ["allium", 1.95, 4.6], ["allium", 3.4, 4.85], ["allium", 5, 5.1], ["allium", 5.1, 4.1], ["allium", 6.8, 5.2],
    ["daffodil", 1.85, 3.3], ["daffodil", 7.4, 2.85], ["daffodil", 9, 4], ["daffodil", 11.15, 4.15],
    ["daffodil", 11.75, 1.6], ["daffodil", 15, 1.85], ["daffodil", 13.3, 1.2],

    // ---- part shade, around the birdbath and the stepping stones ----
    ["geranium", 9.45, 4.9], ["geranium", 10.85, 5], ["geranium", 10.2, 4.05],         // wild geranium, left of the stones
    ["coral", 10.15, 3], ["coral", 12.3, 2.25], ["coral", 13.25, 2], ["coral", 13.15, 3], ["coral", 12.4, 1.25],   // coral bells beside the stones
    ["phlox", 11.85, 0.5], ["phlox", 13.1, 0.65], ["phlox", 13.95, 1.1], ["phlox", 14.9, 0.9], ["phlox", 15.6, 1.5],   // wild blue phlox along the front
    ["aster", 14.4, 5], ["aster", 14.15, 3.65], ["aster", 14.5, 2.35],                 // heart-leaved asters: the fall blue

    // ---- shade, under the tree ----
    ["goldenrod", 15.4, 6], ["goldenrod", 15.5, 4.25], ["goldenrod", 15.8, 2.9],       // zigzag goldenrod next to the asters: the fall gold
    ["hosta", 16.8, 5.35], ["hosta", 17.3, 3.5], ["hosta", 19.85, 3.2],
    ["fern", 18.1, 6.25], ["fern", 18.7, 4.25], ["fern", 18.45, 2.2],                  // maidenhair ferns
    ["foam", 16.55, 1.5], ["foam", 17.45, 1.65], ["foam", 19.55, 1.9], ["foam", 21.55, 3.75], ["foam", 21.2, 2.9],   // foamflower along the front
    ["bluebells", 16.3, 4], ["bluebells", 18.6, 3], ["bluebells", 20.6, 6.2]           // Virginia bluebells: April blue, gone by summer
  ]
};
