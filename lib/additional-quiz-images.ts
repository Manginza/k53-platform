/**
 * Alt text for Additional Quiz pictures.
 *
 * The text describes what is drawn. It does not state the rule the question
 * is testing, and the control diagrams are described only as numbered diagrams.
 */

const ALT_BY_FILE: Record<string, string> = {
  'R5-pedestrian-priority.png': 'Red circular road sign with a pedestrian symbol',
  'R6-yield-oncoming.png': 'Circular road sign with two arrows facing each other',
  'R2.2-yield-mini-circle.png': 'Yield sign with circular arrows',
  'R213-no-u-turn.png': 'Circular prohibition sign with a U-turn arrow',
  'R207-no-hitch-hiking.png': 'Circular prohibition sign with a hitch-hiker symbol',
  'R218-no-pedestrians.png': 'Circular prohibition sign with a pedestrian symbol',
  'R203-axle-mass-limit.png': 'Circular prohibition sign with an axle and a mass',
  'R239-width-limit.png': 'Circular prohibition sign with a width measurement',
  'R133-headlights-on.png': 'Blue circular sign with a headlight symbol',
  'R137-roundabout.png': 'Blue circular sign with three curved arrows',
  'R111-cyclists-only.png': 'Blue circular sign with a bicycle symbol',
  'R403-residential-area.png': 'Blue rectangular sign with a house and people',
  'R401-freeway-begins.png': 'Blue rectangular sign showing a freeway',
  'R323-P-disabled-parking.png': 'Blue parking sign with a wheelchair symbol',
  'R101-600-end-minimum-speed.png': 'Circular sign with a speed figure crossed out',
  'R229-no-goods-vehicles.png': 'Circular prohibition sign with a truck symbol',
  'W104-t-junction.png': 'Triangular warning sign with a T-junction symbol',
  'W115-y-junction.png': 'Triangular warning sign with a forked-road symbol',
  'W201-traffic-circle-ahead.png': 'Triangular warning sign with circular arrows',
  'W206-hairpin-bend.png': 'Triangular warning sign with a sharp bend',
  'W302-stop-ahead.png': 'Triangular warning sign with a small stop symbol',
  'W308-children.png': 'Triangular warning sign with two children',
  'W310-cattle.png': 'Triangular warning sign with a cow',
  'W318-railway-crossing.png': 'Triangular warning sign with a train',
  'W319-tunnel.png': 'Triangular warning sign with a tunnel',
  'W334-falling-rocks.png': 'Triangular warning sign with falling rocks',
  'W349-crosswinds.png': 'Triangular warning sign with a windsock',
  'IN14-synchronised-signals.png': 'Green information sign with a traffic light and a speed',
  'diagram-zig-zag-zone.png': 'Diagram of zig-zag lines on the road before a pedestrian crossing',
  'diagram-box-junction.png': 'Diagram of a criss-cross box painted in a junction',
  'controls-light-vehicle.png': 'Numbered diagram of light-vehicle controls',
  'controls-heavy-vehicle.png': 'Numbered diagram of heavy-vehicle controls',
  'controls-motorcycle.png': 'Numbered diagram of motorcycle controls',
}

export function additionalQuizImageAlt(imageRef: string | null | undefined, questionNumber: number): string {
  if (imageRef && ALT_BY_FILE[imageRef]) return ALT_BY_FILE[imageRef]
  return `Illustration for question ${questionNumber}`
}
