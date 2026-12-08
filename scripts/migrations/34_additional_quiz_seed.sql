-- 34_additional_quiz_seed.sql
-- Additional Quiz questions, plus the Code 1 course page that opens them.
--
-- Run after 31_quiz_question_section.sql (column section) and
-- 33_quiz_question_vehicle_code.sql (column vehicle_code). Question
-- explanations also need scripts/migrations/26 and 27.
--
-- One course, code additional-quiz, holds 80 questions: 28 shared rules,
-- 28 shared signs (vehicle_code NULL) and 8 controls each for code8,
-- code10 and code1. A separate course, code code1, is only the motorcycle
-- entry page. It has no questions of its own.
--
-- Safe to run again. A question whose text is already stored is updated.
-- A new stem is inserted. A reviewed explanation is left alone. Code 1 is
-- not removed if it has gained questions of its own.
--
-- Run this yourself in the SQL editor when you are ready. Nothing in the
-- app or in CI applies it.

BEGIN;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'quiz_questions' AND column_name = 'section'
  ) THEN
    RAISE EXCEPTION 'quiz_questions.section is missing. Run 31_quiz_question_section.sql first.';
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'quiz_questions' AND column_name = 'vehicle_code'
  ) THEN
    RAISE EXCEPTION 'quiz_questions.vehicle_code is missing. Run 33_quiz_question_vehicle_code.sql first.';
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'question_explanations' AND column_name = 'category'
  ) THEN
    RAISE EXCEPTION 'question_explanations.category is missing. Run migrations 26 and 27 first.';
  END IF;
END $$;

INSERT INTO public.courses (title, description, code)
VALUES
  (
    'Additional Quiz',
    'Paid extra exam paper: 28 rules, 28 signs and 8 controls for one licence code. Open it from the Code 8, Code 10, 11 & 14, or Code 1 course page.',
    'additional-quiz'
  ),
  (
    'Code 1 (Motorcycle)',
    'Paid Additional Quiz for a motorcycle learner''s licence (Code 1). 28 rules, 28 signs and 8 motorcycle controls. Full access is required.',
    'code1'
  )
ON CONFLICT (code) DO UPDATE
SET title = EXCLUDED.title,
    description = EXCLUDED.description
WHERE public.courses.title IS DISTINCT FROM EXCLUDED.title
   OR public.courses.description IS DISTINCT FROM EXCLUDED.description;

WITH v(question, option_a, option_b, option_c, correct_answer, image_url, image_ref, section, vehicle_code, why, category) AS (
VALUES
  ('Which statement about the minimum age for a learner''s licence is correct?', '16 for a motorcycle of 125 cm³ or less, 17 for a light motor vehicle, 18 for heavy vehicles and bigger motorcycles', '16 for any vehicle, as long as a parent signs consent', '18 for every class of vehicle, including small motorcycles', 'A', NULL, NULL, 'rules', NULL, 'A learner''s licence for a motorcycle up to 125 cm³ is available from 16, a light motor vehicle (Code 8/B) from 17, and every other class (heavy vehicles, motorcycles over 125 cm³) from 18.', 'Rule of the road'),
  ('Which of these conditions does NOT, on its own, stop you from getting a learner''s or driving licence?', 'Uncontrolled epilepsy', 'Deafness', 'Sudden attacks of disabling giddiness or fainting', 'B', NULL, NULL, 'rules', NULL, 'The Act disqualifies people with uncontrolled epilepsy, sudden fainting or giddiness, uncontrolled diabetes, certain mental illness and similar conditions. Deafness is not on that list.', 'Rule of the road'),
  ('For how long is a learner''s licence valid after you pass the test?', '12 months', '5 years', '24 months', 'C', NULL, NULL, 'rules', NULL, 'A learner''s licence is valid for 24 months. If it expires before you get your driving licence you must write the learner''s test again.', 'Rule of the road'),
  ('Your car breaks down on the roadway of a rural road where it is a danger to traffic. Where must you place your warning triangle?', 'Against the rear bumper, so it stays with the car', 'At least 10 m in front of the vehicle', 'At least 45 m behind the vehicle, facing approaching traffic', 'C', NULL, NULL, 'rules', NULL, 'The emergency warning sign must be placed at least 45 m from the vehicle, on the side of approaching traffic, so drivers see it in time.', 'Rule of the road'),
  ('How far may a load stick out beyond the front and the back of a motor vehicle?', 'Not more than 300 mm at the front and 1.8 m at the back', 'Not more than 1 m at the front and 3 m at the back', 'Nothing may stick out at the front or the back', 'A', NULL, NULL, 'rules', NULL, 'A load may not project more than 300 mm beyond the front end or more than 1.8 m beyond the rear end of the vehicle (motorcycles have their own, smaller limits).', 'Rule of the road'),
  ('You leave your car parked on a public road at night. In which case may you leave it with NO lights on?', 'When it is on the roadway of a dark rural road', 'When it is in a parking place demarcated by road traffic signs', 'When you will be back within 30 minutes', 'B', NULL, NULL, 'rules', NULL, 'At night a parked vehicle must show parking lamps unless it is in a demarcated parking place, completely off the roadway, or within 12 m of a lit street lamp.', 'Rule of the road'),
  ('When must a motorcycle''s headlamp be switched on?', 'Only between sunset and sunrise', 'At all times while it is being ridden on a public road', 'Only on freeways and in tunnels', 'B', NULL, NULL, 'rules', NULL, 'A motorcycle''s headlamp must be on whenever it is ridden on a public road, day or night, so other drivers can see it.', 'Rule of the road'),
  ('You are driving with your main (bright) beam on at night. When must you switch to dipped beam?', 'Only once you enter a town', 'Never on a freeway, because it is unsafe to dip there', 'When the main beam could dazzle the driver of an oncoming vehicle or one close ahead of you', 'C', NULL, NULL, 'rules', NULL, 'Dip your lights whenever the main beam could dazzle other drivers, such as oncoming traffic or a vehicle you are following closely.', 'Rule of the road'),
  ('Which of these is legal while you are driving?', 'Talking on a phone that is mounted in a holder and used hands-free', 'Holding the phone between your ear and your shoulder', 'Holding the phone to read a message while you wait at a red robot', 'A', NULL, NULL, 'rules', NULL, 'You may not drive while holding a phone in your hand or with any other part of your body. Waiting at a robot still counts as driving. Only hands-free use is allowed.', 'Rule of the road'),
  ('Which of these vehicles may legally use a freeway?', 'A motorcycle with a 125 cm³ engine', 'A motor tricycle', 'A tractor', 'A', NULL, NULL, 'rules', NULL, 'Freeways are closed to motorcycles of 50 cm³ or less, motor tricycles, tractors, pedestrians, pedal cycles and animal-drawn vehicles, among others. A 125 cm³ motorcycle may use one.', 'Rule of the road'),
  ('At night, someone drives a herd of cattle along a public road. What warning must there be?', 'A white torch that can be seen from 50 m', 'A person with a red light that can be seen from at least 150 m', 'No light is needed on a rural road', 'B', NULL, NULL, 'rules', NULL, 'Animals driven on a public road at night must be tended by a person carrying a red light visible from at least 150 m, so drivers can slow down in time.', 'Rule of the road'),
  ('You tow a broken-down car with a tow-rope. Who must sit behind the wheel of the towed car?', 'Anyone who is at least 16 years old', 'Nobody, because the rope keeps the car straight', 'A person licensed to drive that class of vehicle', 'C', NULL, NULL, 'rules', NULL, 'The steering of a towed vehicle must be controlled by a person who holds a licence for that class of vehicle (unless its steerable wheels are lifted clear of the ground or are steered by the towing device).', 'Rule of the road'),
  ('Zig-zag lines are painted on the road just before a pedestrian crossing. What may you NOT do in this zone?', 'Use your indicators', 'Drive in the left-hand lane', 'Overtake or stop, except to give way to pedestrians or in traffic', 'C', '/images/additional-quiz/diagram-zig-zag-zone.png', 'diagram-zig-zag-zone.png', 'rules', NULL, 'The zig-zag zone warns of a pedestrian crossing. You may not overtake or stop in it, except to yield to pedestrians or when traffic forces you to.', 'Rule of the road'),
  ('When may you drive into a yellow criss-cross box junction?', 'Only when your exit is clear, so you will not have to stop inside the box', 'Whenever your robot is green, even if traffic ahead is queuing', 'Only when you are turning left', 'A', '/images/additional-quiz/diagram-box-junction.png', 'diagram-box-junction.png', 'rules', NULL, 'You may not stop on a box junction (the only exception is a vehicle entering from the side road to turn). Enter only if your exit is clear, so you do not block cross traffic.', 'Rule of the road'),
  ('What is the correct order of the K53 defensive-driving hazard procedure?', 'Search, Predict, Identify, Decide, Execute', 'Search, Identify, Predict, Decide, Execute', 'Identify, Search, Decide, Predict, Execute', 'B', NULL, NULL, 'rules', NULL, 'S-I-P-D-E: Search for hazards, Identify them, Predict what they may do, Decide what to do, then Execute it.', 'Rule of the road'),
  ('How often should you check your mirrors in normal driving?', 'About once a minute', 'Every 5 to 8 seconds, and before you slow down, signal or change direction', 'Only when you want to change lanes', 'B', NULL, NULL, 'rules', NULL, 'K53 expects a mirror check every 5–8 seconds and always before you brake, signal, turn or change lanes.', 'Rule of the road'),
  ('Under K53, what is the minimum following distance for a heavy motor vehicle?', '2 seconds', '1 second', '3 seconds', 'C', NULL, NULL, 'rules', NULL, 'In the driving test the minimum is 2 seconds for a light vehicle and 3 seconds for a heavy vehicle (the manual recommends 3 s and 6 s). Increase it in rain, poor visibility or with a heavy load.', 'Rule of the road'),
  ('Someone was injured in a crash you were involved in. When may you move your vehicle before a traffic officer allows it?', 'Only if it completely blocks the road, and only after marking its position on the road', 'As soon as you have taken photos of the scene', 'Whenever the other driver agrees to it', 'A', NULL, NULL, 'rules', NULL, 'If anyone is injured or killed, you may not move the vehicle unless it totally obstructs traffic, and then only after marking its position on the road.', 'Rule of the road'),
  ('After a crash, before you have reported it to the police, may you drink alcohol to calm down?', 'No, unless a medical practitioner gives or prescribes it for injury or shock', 'Yes, one drink is fine because you are no longer driving', 'Yes, as long as nobody was injured', 'A', NULL, NULL, 'rules', NULL, 'A driver involved in a crash may not take any intoxicating liquor or drug until reported to the police, except on a doctor''s instruction for injury or shock.', 'Rule of the road'),
  ('Some friends want to hold a car race on a public road. What do they need first?', 'A letter from the nearest police station only', 'Prior written consent from the provincial MEC or the local authority', 'Nothing, if they race late at night when the road is quiet', 'B', NULL, NULL, 'rules', NULL, 'Racing or speed trials on a public road are illegal without the prior written consent of the MEC or the local authority concerned.', 'Rule of the road'),
  ('When working out how many adults may sit on a seat, how much seat width counts per person?', '250 mm', '600 mm', '380 mm', 'C', NULL, NULL, 'rules', NULL, 'The number of seated passengers is worked out at 380 mm of seat width per person.', 'Rule of the road'),
  ('People ride on the open back of a goods vehicle (bakkie). How high must the sides be?', 'At least 150 mm for everyone', 'No sides are needed if the driver goes slowly', 'At least 350 mm above the surface if they sit, or 900 mm if they stand', 'C', NULL, NULL, 'rules', NULL, 'Persons carried in the goods area must be enclosed to at least 350 mm above the surface they sit on, or 900 mm above the surface they stand on.', 'Rule of the road'),
  ('You load goods on the roof of your car. How high may the load be?', 'No higher above the roof than half the car''s height', 'Up to 1 m above the roof', 'Any height, as long as it is tied down', 'A', NULL, NULL, 'rules', NULL, 'A load on the roof of a motor car may not be higher than half the car''s height (bicycles are an exception).', 'Rule of the road'),
  ('Outside an urban area there is no marked parking bay. Where may you legally park?', 'On the roadway, as close to the left edge as possible', 'Off the roadway (for example on the shoulder), with no part of the vehicle within 1 m of the roadway''s edge', 'On the roadway, as long as your hazard lights are on', 'B', NULL, NULL, 'rules', NULL, 'Outside urban areas you may not park on the roadway (shoulders excluded) or with any part of the vehicle within 1 m of its edge, unless in a demarcated parking place.', 'Rule of the road'),
  ('You want to turn right off a two-way road. Where should your vehicle be just before you turn?', 'Close to the left kerb', 'As close as is safe to the left of the middle of the road', 'Over the centre line, in the oncoming lane', 'B', NULL, NULL, 'rules', NULL, 'Before turning right on a two-way road, move as near as practicable to the immediate left of the middle of the road.', 'Rule of the road'),
  ('Where must the licence disc be shown on a car that has a windscreen?', 'On the rear window', 'On the dashboard in front of the driver', 'On the lower left-hand corner of the windscreen, readable from outside', 'C', NULL, NULL, 'rules', NULL, 'The licence disc must be displayed on the lower left-hand side of the windscreen so it can be read from outside.', 'Rule of the road'),
  ('You are on a freeway with three lanes in your direction and you are not overtaking. Where should you drive?', 'In the left lane, moving right only to overtake', 'In the right lane, if you are at the speed limit', 'In any lane you like', 'A', NULL, NULL, 'rules', NULL, 'Keep left: use the left lane and move right only to overtake (or where signs, turns or traffic require it).', 'Rule of the road'),
  ('In a town, on which kind of road may you NOT park on the roadway?', 'A two-way road less than 5.5 m wide', 'A one-way road wider than 9 m', 'A road that has street lights', 'A', NULL, NULL, 'rules', NULL, 'In urban areas you may not park on the roadway of a road less than 5.5 m wide, unless it is a one-way road (or signs allow it).', 'Rule of the road'),
  ('You see this sign at the entrance to a street in a busy shopping area. What does it tell drivers?', 'Only a vehicle delivering or loading goods, a maintenance vehicle, or an emergency vehicle may enter, at no more than 15 km/h, and it must give way to pedestrians', 'Pedestrians must give way to all vehicles here', 'There is a pedestrian crossing 150 m ahead', 'A', '/images/additional-quiz/R5-pedestrian-priority.png', 'R5-pedestrian-priority.png', 'signs', NULL, 'Sign R5 (SADC Road Traffic Signs Manual, Volume 1, May 2012, section 2.2.7) allows only a vehicle that is delivering or loading goods, a maintenance vehicle, or an emergency vehicle into the pedestrian area. Those vehicles must yield to pedestrians and must not go faster than 15 km/h unless another speed sign says so.', 'Road sign'),
  ('This round sign stands before a narrow bridge. You travel in the direction of the red arrow. What must you do?', 'Carry on, because oncoming vehicles must wait for you', 'Give way to vehicles coming from the front before you enter the narrow section', 'Sound your hooter and drive onto the bridge', 'B', '/images/additional-quiz/R6-yield-oncoming.png', 'R6-yield-oncoming.png', 'signs', NULL, 'R6 (yield to oncoming traffic): the red arrow is your direction. Wait for oncoming traffic to clear the narrow section first.', 'Road sign'),
  ('What does this yield sign with circular arrows mean?', 'Roundabout: you always have right of way once you reach it', 'U-turns are allowed here', 'Mini-circle: give way to a vehicle that will cross a yield line before you, and go clockwise', 'C', '/images/additional-quiz/R2.2-yield-mini-circle.png', 'R2.2-yield-mini-circle.png', 'signs', NULL, 'R2.2 (yield at mini-circle): the first vehicle to cross its yield line has right of way. Travel clockwise around the circle.', 'Road sign'),
  ('Where this sign is shown, what are you not allowed to do?', 'Turn right into a driveway', 'Overtake', 'Make a U-turn', 'C', '/images/additional-quiz/R213-no-u-turn.png', 'R213-no-u-turn.png', 'signs', NULL, 'R213 prohibits U-turns.', 'Road sign'),
  ('What does this sign with a raised thumb prohibit?', 'Hitch-hiking, and stopping to pick up hitch-hikers', 'Waving to other drivers', 'Giving hand signals', 'A', '/images/additional-quiz/R207-no-hitch-hiking.png', 'R207-no-hitch-hiking.png', 'signs', NULL, 'R207 means no hitch-hiking. Drivers may not stop to pick up hitch-hikers either.', 'Road sign'),
  ('Who may not go past this sign?', 'Pedal cyclists', 'Pedestrians', 'Motorcyclists', 'B', '/images/additional-quiz/R218-no-pedestrians.png', 'R218-no-pedestrians.png', 'signs', NULL, 'R218 means no pedestrians beyond this point (often found at freeway on-ramps).', 'Road sign'),
  ('This sign shows ''2 t'' above a vehicle axle. What is it limiting?', 'The total mass of the vehicle and its load', 'The mass on any one axle of a vehicle', 'The minimum mass a vehicle must have to use the road', 'B', '/images/additional-quiz/R203-axle-mass-limit.png', 'R203-axle-mass-limit.png', 'signs', NULL, 'R203 is an axle mass limit: no single axle may carry more than the mass shown.', 'Road sign'),
  ('What does the ''2,1 m'' between the two arrowheads on this sign mean?', 'The lane is 2.1 m from the kerb', 'Keep 2.1 m from the vehicle ahead', 'Vehicles (including their loads) wider than 2.1 m may not pass', 'C', '/images/additional-quiz/R239-width-limit.png', 'R239-width-limit.png', 'signs', NULL, 'R239 is a width limit: no vehicle wider than the width shown may go past.', 'Road sign'),
  ('You see this blue sign before a tunnel. What must you do?', 'Switch on your headlights', 'Switch on your hazard lights', 'Flash your lights at oncoming traffic', 'A', '/images/additional-quiz/R133-headlights-on.png', 'R133-headlights-on.png', 'signs', NULL, 'R133 is a command sign: drive with your headlights on from this point.', 'Road sign'),
  ('What does this blue sign with three curved arrows tell you?', 'Roundabout: go clockwise and give way to traffic coming from your right', 'Recycling depot ahead', 'You may turn in any direction you like', 'A', '/images/additional-quiz/R137-roundabout.png', 'R137-roundabout.png', 'signs', NULL, 'R137 (roundabout): travel clockwise around the circle and yield to vehicles approaching from your right, unless signs say otherwise.', 'Road sign'),
  ('Who may use the part of the road marked with this sign?', 'Cyclists and motorcyclists', 'Only pedal cyclists', 'All vehicles, but watch out for cyclists', 'B', '/images/additional-quiz/R111-cyclists-only.png', 'R111-cyclists-only.png', 'signs', NULL, 'R111 reserves the lane or path for pedal cyclists only.', 'Road sign'),
  ('You drive past this sign into an area. Which rules now apply?', 'Children must stay on the pavement and the speed limit is 60 km/h', 'You may park anywhere at any time', 'Pedestrians and children have right of way, and the general speed limit is 30 km/h', 'C', '/images/additional-quiz/R403-residential-area.png', 'R403-residential-area.png', 'signs', NULL, 'Sign R403 (SADC Road Traffic Signs Manual, Volume 1, May 2012, section 2.6.3) tells drivers to yield to pedestrians and to children who may be in the roadway, and to keep to a general speed limit of 30 km/h unless another speed sign is shown. A vehicle over 3 500 kg, or one with more than 10 passenger seats, may enter only for local access or delivery, and the area is not a through route.', 'Road sign'),
  ('What does this sign tell you about the road you are on?', 'The freeway ends here', 'There is a bridge over a railway line ahead', 'A freeway starts here and freeway rules apply', 'C', '/images/additional-quiz/R401-freeway-begins.png', 'R401-freeway-begins.png', 'signs', NULL, 'R401 marks the start of a freeway, where freeway rules (vehicle restrictions, no stopping and so on) apply.', 'Road sign'),
  ('Who may park in a bay marked with this sign?', 'Only a vehicle carrying a disabled person, showing the disabled-persons sticker', 'Any driver, for up to 15 minutes', 'Only ambulances', 'A', '/images/additional-quiz/R323-P-disabled-parking.png', 'R323-P-disabled-parking.png', 'signs', NULL, 'Parking reserved for disabled persons may be used only by a disabled driver, or a driver conveying a disabled person, whose vehicle displays the required sticker.', 'Road sign'),
  ('What does this sign mean? The ''50'' is crossed out.', 'You may not drive at exactly 50 km/h', 'The minimum speed of 50 km/h ends here', 'The 50 km/h speed limit starts here', 'B', '/images/additional-quiz/R101-600-end-minimum-speed.png', 'R101-600-end-minimum-speed.png', 'signs', NULL, 'R101-600 marks the end of a minimum speed restriction. You no longer have to keep to at least 50 km/h.', 'Road sign'),
  ('Which vehicles does this sign stop from going any further?', 'Every vehicle that is towing a trailer', 'Goods vehicles', 'Buses and minibuses', 'B', '/images/additional-quiz/R229-no-goods-vehicles.png', 'R229-no-goods-vehicles.png', 'signs', NULL, 'Sign R229 (SADC Road Traffic Signs Manual, Volume 1, May 2012, section 2.4.18) requires drivers of goods vehicles not to proceed beyond the sign. Buses are prohibited by a different sign (R227). When only goods vehicles over a stated gross vehicle mass are prohibited, the manual uses sign R230 (section 2.4.2), not R229. Section 2.1.7 note (3) uses 3 500 kg when it describes which trucks the heavy-vehicle signs are aimed at. That figure is not the wording of R229, so it is not the answer.', 'Road sign'),
  ('What does this warning sign with a ''T'' symbol tell you?', 'Crossroads ahead where you have right of way', 'A side road joins from the left', 'The road ends at a T-junction ahead, so you must turn left or right', 'C', '/images/additional-quiz/W104-t-junction.png', 'W104-t-junction.png', 'signs', NULL, 'W104 warns of a T-junction ahead. The road ends, so prepare to stop or yield and to turn.', 'Road sign'),
  ('This warning sign shows a road splitting in two. What should you expect?', 'A Y-junction (fork) ahead, so choose your branch in good time', 'A dual carriageway begins', 'Two lanes merge into one', 'A', '/images/additional-quiz/W115-y-junction.png', 'W115-y-junction.png', 'signs', NULL, 'W115 warns of a Y-junction: the road forks ahead.', 'Road sign'),
  ('What should you expect after this triangular sign with circular arrows?', 'A traffic circle ahead, so slow down and be ready to give way', 'A U-turn area', 'A one-way road ahead', 'A', '/images/additional-quiz/W201-traffic-circle-ahead.png', 'W201-traffic-circle-ahead.png', 'signs', NULL, 'W201 warns of a traffic circle ahead.', 'Road sign'),
  ('Which hazard is shown on this warning sign?', 'No U-turn', 'A hairpin bend (a very sharp bend turning back on itself)', 'A side road on the right', 'B', '/images/additional-quiz/W206-hairpin-bend.png', 'W206-hairpin-bend.png', 'signs', NULL, 'W206 warns of a hairpin bend. Slow down well before it.', 'Road sign'),
  ('You see this triangle with a small STOP sign inside it. What does it mean?', 'Stop immediately at this sign', 'A police roadblock is ahead', 'There is a stop sign ahead, so prepare to stop', 'C', '/images/additional-quiz/W302-stop-ahead.png', 'W302-stop-ahead.png', 'signs', NULL, 'W302 warns that a stop sign is ahead. It does not itself require you to stop here.', 'Road sign'),
  ('What hazard does this sign warn you about?', 'A marked pedestrian crossing ahead', 'A playground where no vehicles may enter', 'Children may be on or near the road, for example near a school', 'C', '/images/additional-quiz/W308-children.png', 'W308-children.png', 'signs', NULL, 'W308 warns of children: expect them near the road and slow down.', 'Road sign'),
  ('What should you do when you see this sign on a rural road?', 'Slow down and watch for cattle on or near the road', 'Stop, because a cattle auction is ahead', 'Hoot continuously to chase animals away', 'A', '/images/additional-quiz/W310-cattle.png', 'W310-cattle.png', 'signs', NULL, 'W310 warns of cattle on the road. Reduce speed and be ready to stop.', 'Road sign'),
  ('What does this warning sign with a train on it mean?', 'A railway station with parking ahead', 'A railway level crossing ahead', 'Trams share the lane ahead', 'B', '/images/additional-quiz/W318-railway-crossing.png', 'W318-railway-crossing.png', 'signs', NULL, 'W318 warns of a railway level crossing ahead. Slow down, look and listen.', 'Road sign'),
  ('What does this sign warn you about?', 'A bridge ahead with a height limit', 'A tunnel ahead, so switch on your headlights and do not overtake', 'The entrance to a parking garage', 'B', '/images/additional-quiz/W319-tunnel.png', 'W319-tunnel.png', 'signs', NULL, 'W319 warns of a tunnel ahead.', 'Road sign'),
  ('This sign is common on mountain passes. What does it warn of?', 'A loose gravel surface', 'Quarry trucks entering the road', 'Rocks may fall onto the road or be lying on it', 'C', '/images/additional-quiz/W334-falling-rocks.png', 'W334-falling-rocks.png', 'signs', NULL, 'W334 warns of falling rocks.', 'Road sign'),
  ('Why does this warning sign show a windsock?', 'Strong crosswinds may push your vehicle sideways', 'There is an airport ahead', 'Low-flying aircraft are ahead', 'A', '/images/additional-quiz/W349-crosswinds.png', 'W349-crosswinds.png', 'signs', NULL, 'W349 warns of crosswinds. Hold the steering firmly and slow down, especially with a high or light vehicle.', 'Road sign'),
  ('This green sign shows a traffic light and ''55 km/h''. What does it mean?', 'The traffic signals ahead are synchronised for a speed of 55 km/h', 'You must drive at exactly 55 km/h', 'A speed camera is set at 55 km/h at the next robot', 'A', '/images/additional-quiz/IN14-synchronised-signals.png', 'IN14-synchronised-signals.png', 'signs', NULL, 'IN14 is an information sign: the robots ahead are timed (synchronised) so you get green lights at the speed shown.', 'Road sign'),
  ('Light vehicle diagram: you will wait a long time at a red robot in a manual car. Which controls keep the car still so you can rest your feet?', '7 and 6 (parking brake on, gear lever in neutral)', '8 and 9, both held down the whole time', '10 and 8 (holding the clutch at biting point with some accelerator)', 'A', '/images/additional-quiz/controls-light-vehicle.png', 'controls-light-vehicle.png', 'controls', 'code8', 'When stopped for a long time, apply the parking brake (7) and select neutral (6). Holding the clutch down or riding the biting point wears it and risks rolling.', 'Vehicle control'),
  ('Light vehicle diagram: what can mirrors 1 and 3 NOT show you, so that you must turn your head before changing lanes?', 'Traffic directly behind you', 'The blind spot beside and just behind the car', 'The road far behind you', 'B', '/images/additional-quiz/controls-light-vehicle.png', 'controls-light-vehicle.png', 'controls', 'code8', 'Mirrors leave a blind spot to the side and rear. Check it with a quick look over your shoulder before moving off or changing lanes.', 'Vehicle control'),
  ('Light vehicle diagram: a child runs into the road and you must stop as quickly as possible. Which control do you press first, firmly?', '7', '8', '9', 'C', '/images/additional-quiz/controls-light-vehicle.png', 'controls-light-vehicle.png', 'controls', 'code8', 'Brake first with the footbrake (9). Press the clutch (8) just before the car stops so it does not stall. The parking brake (7) is not an emergency brake.', 'Vehicle control'),
  ('Light vehicle diagram: a pedestrian is about to step out without looking. Which control do you use to warn them?', '5, the indicator', '10, revving the engine', '11, with a short blast in good time', 'C', '/images/additional-quiz/controls-light-vehicle.png', 'controls-light-vehicle.png', 'controls', 'code8', 'The hooter (11) warns other road users of danger. Use a short blast, in good time.', 'Vehicle control'),
  ('Light vehicle diagram: you are about to turn left into a side road. In what order do you use the controls to slow down and change to a lower gear?', '9 to slow down first, then 8 and 6 to change down', '8 and 6 to change down first, then 9', '7 to slow down, then 10', 'A', '/images/additional-quiz/controls-light-vehicle.png', 'controls-light-vehicle.png', 'controls', 'code8', 'K53: brake to the right speed first (9), then press the clutch (8) and select the lower gear (6). Gears are not for slowing down.', 'Vehicle control'),
  ('Light vehicle diagram: why should you not drive with your left foot resting lightly on 8?', 'It is required, so you are ready to change gear quickly', 'It makes the clutch slip, which wears it out and reduces your control', 'It switches off the brake lights', 'B', '/images/additional-quiz/controls-light-vehicle.png', 'controls-light-vehicle.png', 'controls', 'code8', 'K53: do not let the clutch slip, i.e. do not drive with the clutch pedal (8) lightly pressed. Use it only to pull away, change gear or stop.', 'Vehicle control'),
  ('Light vehicle diagram: how should you hold number 4 when driving straight?', 'One hand at the top, the other resting on 6', 'Both hands, at the ten-to-two or quarter-to-three position', 'Both hands at the bottom, close together', 'B', '/images/additional-quiz/controls-light-vehicle.png', 'controls-light-vehicle.png', 'controls', 'code8', 'Keep both hands on the steering wheel (4) at ten-to-two or quarter-to-three. Take one off only to use another control.', 'Vehicle control'),
  ('Light vehicle diagram: you are approaching a stop sign. Which order of controls stops the car smoothly?', 'Press 8 first and coast to the line, then press 9', 'Pull up 7 to stop, then press 8', 'Check 1 and 3, press 9 smoothly, then press 8 just before the car stops', 'C', '/images/additional-quiz/controls-light-vehicle.png', 'controls-light-vehicle.png', 'controls', 'code8', 'Mirrors first (1 and 3), then the footbrake (9). Press the clutch (8) only just before stopping. Do not coast with the clutch down.', 'Vehicle control'),
  ('Heavy vehicle diagram: your truck has air brakes. What must you do before you release 7 and move off?', 'Let the engine build up air pressure until the gauge shows it is safe', 'Pump 9 quickly a few times to let some air out', 'Move off at once, because the air builds up while you drive', 'A', '/images/additional-quiz/controls-heavy-vehicle.png', 'controls-heavy-vehicle.png', 'controls', 'code10', 'With air brakes, let the pressure build to the safe working level (warning light or buzzer off) before releasing the parking brake (7).', 'Vehicle control'),
  ('Heavy vehicle diagram: you turn left in a long truck. Which mirror do you check so the vehicle follows the correct course?', '1, the interior rear-view mirror only', '3, the side mirror on the side you are turning towards', '11, the hooter', 'B', '/images/additional-quiz/controls-heavy-vehicle.png', 'controls-heavy-vehicle.png', 'controls', 'code10', 'The K53 heavy-vehicle mirror check says to check the mirror in the direction of the turn so the vehicle follows the correct course. Turning left, that is the left side mirror, numbered 3 on this diagram.', 'Vehicle control'),
  ('Heavy vehicle diagram: a closed load body blocks the view through the interior mirror. Which mirrors do you use to see behind the truck?', 'Only mirror 1, because the side mirrors are not accurate', 'No mirrors; reverse slowly and listen', 'The exterior mirrors numbered 3, because mirror 1 does not give enough vision', 'C', '/images/additional-quiz/controls-heavy-vehicle.png', 'controls-heavy-vehicle.png', 'controls', 'code10', 'The K53 heavy-vehicle mirror rules say to use the exterior mirrors when the interior mirror does not give enough vision, and to check both exterior mirrors when the cabin is enclosed. On this diagram the exterior mirrors are numbered 3.', 'Vehicle control'),
  ('Heavy vehicle diagram: what must be set before you start the engine?', '8 released and 6 in first gear', '9 pressed and 10 held down', '7 applied and 6 in neutral', 'C', '/images/additional-quiz/controls-heavy-vehicle.png', 'controls-heavy-vehicle.png', 'controls', 'code10', 'K53 starting procedure: parking brake (7) on and gear lever (6) in neutral before you start the engine.', 'Vehicle control'),
  ('Heavy vehicle diagram: on a level road you approach a stop street in a loaded truck. How should you slow down?', 'Use 9 to slow down first, then use 8 and 6 to change down', 'Change down through every gear with 8 and 6 instead of braking', 'Press 8 and coast to the line', 'A', '/images/additional-quiz/controls-heavy-vehicle.png', 'controls-heavy-vehicle.png', 'controls', 'code10', 'Slow down with the footbrake (9), then change down. Do not coast with the clutch (8) pressed in.', 'Vehicle control'),
  ('Heavy vehicle diagram: when should you turn number 4?', 'While it is standing still, so the wheels are ready before you move', 'Only while the vehicle is moving, even if slowly', 'Only with one hand, to keep the other on 6', 'B', '/images/additional-quiz/controls-heavy-vehicle.png', 'controls-heavy-vehicle.png', 'controls', 'code10', 'Do not ''dry steer'' (turn the wheel while stationary). It strains the steering and tyres, and K53 penalises it.', 'Vehicle control'),
  ('Heavy vehicle diagram: you are starting on an uphill. Which use of the controls is correct?', 'Release 7 first, then look for the biting point with 8', 'Bring 8 to the biting point with some 10, then release 7 without rolling back', 'Press 9 and 10 at the same time with your right foot', 'B', '/images/additional-quiz/controls-heavy-vehicle.png', 'controls-heavy-vehicle.png', 'controls', 'code10', 'Hill start: clutch (8) to biting point with some accelerator (10), then release the parking brake (7) so the vehicle does not roll back.', 'Vehicle control'),
  ('Heavy vehicle diagram: you are stuck in a traffic queue for several minutes. What should you do with the controls?', 'Keep 8 pressed down and stay in first gear', 'Hold the vehicle on 10 at the biting point', 'Apply 7 and put 6 in neutral', 'C', '/images/additional-quiz/controls-heavy-vehicle.png', 'controls-heavy-vehicle.png', 'controls', 'code10', 'During a long stop, secure the vehicle with the parking brake (7) and neutral (6). Do not hold it on the clutch.', 'Vehicle control'),
  ('Motorcycle diagram: from which side do you get on, and which control do you hold while doing it?', 'From the left, holding 4 (front brake)', 'From the right, holding 2 (clutch)', 'From either side, holding 5 (accelerator)', 'A', '/images/additional-quiz/controls-motorcycle.png', 'controls-motorcycle.png', 'controls', 'code1', 'K53: mount from the left side and hold the front brake (4) so the motorcycle cannot roll.', 'Vehicle control'),
  ('Motorcycle diagram: before you start the engine, where must 1 be?', 'In first gear, with 2 released', 'In neutral, with the neutral light on', 'In second gear, so the motorcycle cannot roll', 'B', '/images/additional-quiz/controls-motorcycle.png', 'controls-motorcycle.png', 'controls', 'code1', 'Select neutral with the gear lever (1) and check the neutral light (with the kill switch on RUN) before starting.', 'Vehicle control'),
  ('Motorcycle diagram: in an emergency stop the rear wheel locks and starts to skid. What should you do?', 'Press 7 even harder', 'Let go of 4 and 7 and pull in 2 only', 'Ease off 7 until the wheel turns again, then brake firmly again', 'C', '/images/additional-quiz/controls-motorcycle.png', 'controls-motorcycle.png', 'controls', 'code1', 'A locked wheel cannot steer or grip. Release the brake (7) slightly so the wheel rolls again, then reapply firmly.', 'Vehicle control'),
  ('Motorcycle diagram: when should you do most of your braking with 4 and 7 for a bend?', 'In the middle of the bend, while leaning', 'After the bend', 'Before the bend, while the motorcycle is upright and going straight', 'C', '/images/additional-quiz/controls-motorcycle.png', 'controls-motorcycle.png', 'controls', 'code1', 'Brake before the bend while upright and going straight. The manual warns never to use the front brake and the handlebars at the same time.', 'Vehicle control'),
  ('Motorcycle diagram: you need to slow down for a robot. Which is correct?', 'Slow down with 4 and 7 first, then use 2 and 1 to change to a lower gear', 'Change down with 2 and 1 to slow down, without braking', 'Pull in 2 and coast to the line', 'A', '/images/additional-quiz/controls-motorcycle.png', 'controls-motorcycle.png', 'controls', 'code1', 'Use both brakes (4 and 7) to slow down, then use the clutch (2) and gear lever (1) to change down. Do not coast.', 'Vehicle control'),
  ('Motorcycle diagram: you are about to move off from the side of the road. Which check is correct?', 'Check 3 only', 'Check 3, then look over your shoulder into the blind spot', 'Sound the hooter and pull off', 'B', '/images/additional-quiz/controls-motorcycle.png', 'controls-motorcycle.png', 'controls', 'code1', 'Mirrors (3) do not show the blind spot. K53 requires a blind-spot check (a look over your shoulder) before you move off.', 'Vehicle control'),
  ('Motorcycle diagram: what happens when you close number 5 while riding in gear?', 'The motorcycle speeds up', 'The motorcycle slows down', 'The front brake comes on', 'B', '/images/additional-quiz/controls-motorcycle.png', 'controls-motorcycle.png', 'controls', 'code1', 'Number 5 is the accelerator (throttle). Closing it reduces engine power, so the motorcycle slows down.', 'Vehicle control'),
  ('Motorcycle diagram: why should you not ride with your fingers resting on 2 all the time?', 'It is required, so you are ready to change gear', 'It switches off the indicator 6', 'You may partly pull it in, which slips the clutch and reduces control', 'C', '/images/additional-quiz/controls-motorcycle.png', 'controls-motorcycle.png', 'controls', 'code1', 'Riding the clutch (2) lets it slip, wears it out and reduces engine braking and control. Use it only to pull away, change gear or stop.', 'Vehicle control')
),
c AS (
  SELECT id FROM public.courses WHERE code = 'additional-quiz'
),
updated AS (
  UPDATE public.quiz_questions AS q
  SET option_a = v.option_a,
      option_b = v.option_b,
      option_c = v.option_c,
      correct_answer = v.correct_answer,
      image_url = v.image_url,
      image_ref = v.image_ref,
      section = v.section,
      vehicle_code = v.vehicle_code,
      test_number = 1
  FROM v
  CROSS JOIN c
  WHERE q.course_id = c.id
    AND q.question = v.question
  RETURNING q.id, q.question
),
inserted AS (
  INSERT INTO public.quiz_questions
    (course_id, test_number, question, option_a, option_b, option_c, correct_answer, image_url, image_ref, section, vehicle_code)
  SELECT c.id, 1, v.question, v.option_a, v.option_b, v.option_c, v.correct_answer, v.image_url, v.image_ref, v.section, v.vehicle_code
  FROM v
  CROSS JOIN c
  WHERE NOT EXISTS (
    SELECT 1 FROM public.quiz_questions AS q
    WHERE q.course_id = c.id AND q.question = v.question
  )
  RETURNING id, question
),
allq AS (
  SELECT id, question FROM updated
  UNION
  SELECT id, question FROM inserted
)
INSERT INTO public.question_explanations (question_id, why, source, reviewed, category)
SELECT allq.id, v.why, 'seed', false, v.category
FROM allq
JOIN v ON v.question = allq.question
ON CONFLICT (question_id) DO UPDATE
SET why = EXCLUDED.why,
    category = EXCLUDED.category,
    source = 'seed',
    updated_at = now()
WHERE public.question_explanations.reviewed = false
  AND public.question_explanations.source IS DISTINCT FROM 'manual';

COMMIT;

-- Rollback (run on its own, only if you want these rows gone):
-- BEGIN;
-- DELETE FROM public.question_explanations
-- WHERE question_id IN (
--   SELECT q.id
--   FROM public.quiz_questions AS q
--   JOIN public.courses AS c ON c.id = q.course_id
--   WHERE c.code = 'additional-quiz'
-- );
-- DELETE FROM public.quiz_questions
-- WHERE course_id IN (SELECT id FROM public.courses WHERE code = 'additional-quiz');
-- DELETE FROM public.courses
-- WHERE code = 'additional-quiz';
-- DELETE FROM public.courses AS c
-- WHERE c.code = 'code1'
--   AND NOT EXISTS (SELECT 1 FROM public.quiz_questions AS q WHERE q.course_id = c.id);
-- COMMIT;
