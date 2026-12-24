/** All words the player reads. DOCS are fiction; HISTORY entries are what the record supports, kept apart on purpose. */
export const DOCS: Record<string, { t: string; by: string; b: string }> = {
  circular: {
    t: 'A printed circular',
    by: 'Found nailed inside the smithy',
    b: 'To the Masters and Overseers of the lower parishes.\n\nPersons returned from Natchez in an altered condition are NOT to be worked, sold or shown. They are to be confined in iron and held for the physician. The change follows death, or comes a little before it. It answers to noise. Fire is sufficient. A blow to the skull is sufficient. A blow to the body is not.\n\nOur grandfathers built this Order to hold what was theirs. What sleeps under us has only ever asked to be fed on the same thing we are.\n\nThe Gate holds.',
  },
  daybook: {
    t: 'Overseer\u2019s daybook',
    by: 'S. Crewe',
    b: 'Nov 3. Two from the quarters gone over the fence. Built it higher.\n\nNov 9. Gate drum stripped again. They took the small gear. I will find who, and it will be the last wheel they ever turn. Searched every cabin and not the crib, for Tull says there is nothing in the crib but rats.\n\nNov 14. The physician has fitted me for the irons. He says the pain is the Root finding its seat. He says I will not need to sleep.\n\nNov 16. I do not sleep.\n\nThe woman in the smokehouse still will not say what she heard. Key is on the hook.',
  },
  lots: {
    t: 'The lot book',
    by: 'Pages 40 and 41',
    b: 'Lot 14. ABIGAIL, abt. 30, seamstress. Lot 15. SAMUEL, 11, her son, quick, reads some, conceal this.\nConveyed to Natchez, Oct 27, on the Order\u2019s account. Not for resale. For Dr. A. Vantreight.\n\nLot 16. RUTH, abt. 52, weaver. Sold to Mobile, 1849. Dau. DINAH retained.\n\nLot 17. ISAIAH, 32, smith. Not to be parted with at any price. Tell him they were sold to Texas. He will work better with something to hate that is far away.',
  },
  bird: {
    t: 'A carved bird',
    by: 'Under the pallet, in the cabin that was theirs',
    b: 'Cypress, no longer than a thumb. Samuel had been working at it since the summer. One wing is finished. The other is still inside the wood.\n\nOn the underside he has cut four letters, small, where nobody would look for them. He was not supposed to know how to make letters.\n\nI S A I',
  },
  harbor: {
    t: 'Marks under the pot',
    by: 'Hush harbor',
    b: 'Scratched in the soot on the inside of the pot, in more than one hand:\n\nSTAR FIRST. THEN WATER. THEN THE LONG BARN AND THE LANDING BEHIND IT.\nNOT THE EAST ROAD. EAST ROAD IS THEIRS.\nKNOCK LIKE RAIN, THEN STOP.\n\nAnd under that, older:\n\nWE WERE HERE. WE SANG.',
  },
  vantreight: {
    t: 'Letter on good paper',
    by: 'Dr. Ansel Vantreight, Natchez',
    b: 'Crewe,\n\nYou complain that the irons have closed over. They have not closed over. They have been accepted. The growth takes the shape of whatever holds a body longest, which is why the field hands give us so little and you give us so much. You have loved that iron all your life.\n\nThe seat of the thing is where the shackle bears. Back, arm, breast. Keep those covered.\n\nThe woman and the boy travel upriver with me on the 22nd. The boy asks questions. I have not been asked a good question in years.\n\nA.V.',
  },
  marks: {
    t: 'Tally on the crib wall',
    by: 'Corn crib',
    b: 'Eleven names, or the marks people used for names, cut one above another with the same nail.\n\nNext to nine of them somebody has scratched a small star.\n\nNext to the last two there is nothing yet. One of them is Josiah\u2019s.',
  },
};
export const HISTORY: Record<string, { t: string; b: string }> = {
  about: {
    t: 'About this story',
    b: 'St. Alcide Parish, Harrow Hall, the Eternal Order, the Root and everyone named here are invented. Slavery, the trade that ran through it and the people who resisted it were not. The horror in this game is not an explanation for what slaveholders did. They needed no monster.',
  },
  year: {
    t: '1857',
    b: 'In March 1857 the Supreme Court\u2019s Dred Scott decision held that Black Americans, free or enslaved, were not citizens. The same year Louisiana outlawed freeing enslaved people altogether.',
  },
  smiths: {
    t: 'Enslaved artisans',
    b: 'Many blacksmiths on Southern plantations were enslaved men whose skill their owners depended on and profited from. Some hired out their own time. Some made keys.',
  },
  ginning: {
    t: 'Ginning season',
    b: 'Cotton was picked from late summer into winter, by hand. Seed was stripped out in the gin house and the lint was packed by a great wooden screw press into bales of about 400 to 500 pounds.',
  },
  collar: {
    t: 'Irons',
    b: 'Iron collars, some with long prongs or bells to stop a person running or lying down, survive in American museum collections. The ones in this game are drawn plain because the real ones were.',
  },
  harbor: {
    t: 'Hush harbors',
    b: 'Enslaved people met in secret in woods and hollows to worship in their own way. People who had been there described wet quilts hung up, or an iron pot turned down, to catch the sound.',
  },
  star: {
    t: 'The North Star',
    b: 'Freedom seekers did use Polaris. In November from Louisiana it stands about a third of the way up the northern sky. The Big Dipper is down on the horizon then, so the crooked W of Cassiopeia is the better guide. Popular tales of songs and quilts used as coded maps are not supported by evidence from the time.',
  },
  railroad: {
    t: 'The Underground Railroad',
    b: 'It was a loose network of people, not a railway: free Black communities above all, enslaved people, and some white allies. Help was thickest near the border states. From Louisiana hardly anyone had it, and most who ran did so alone, often to swamps, to cities, or to find family.',
  },
  natchez: {
    t: 'Forks of the Road, Natchez',
    b: 'Just outside Natchez, Mississippi, stood one of the largest slave markets in the Deep South, second only to New Orleans, from the 1830s until 1863. The site is now part of Natchez National Historical Park.',
  },
};
export const BARKS: Record<string, string[]> = {
  what: ['Who\u2019s that?', 'Something moved.', 'You hear that?'],
  look: ['I\u2019ll have a look.', 'Stay there. I\u2019ll see to it.'],
  there: ['There! By there!', 'It\u2019s the smith!', 'I see him!'],
  lost: ['Lost him. Spread out.', 'He\u2019s gone to ground.'],
  nothing: ['Nothing. Rain.', 'Rats, then.'],
  prints: ['Fresh prints. He came this way.', 'Mud keeps a man\u2019s secrets for nobody.'],
  blood: ['Blood here. He\u2019s hurt.', 'He\u2019s bleeding. Follow it.'],
  reload: ['Loading!', 'I\u2019m dry!'],
  door: ['That door was shut.', 'Who left this open?'],
};
