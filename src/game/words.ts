/** The official document that the lists below were compared with. */
export const CURRICULUM_URL = 'https://assets.publishing.service.gov.uk/media/5a7de93840f0b62305b7f8ee/PRIMARY_national_curriculum_-_English_220714.pdf'

/** Statutory spelling lists from the National Curriculum for England, English Appendix 1. */
export const YEAR_3_4 = `accident accidentally actual actually address answer appear arrive believe bicycle breath breathe build busy business
calendar caught centre century certain circle complete consider continue decide describe different difficult disappear early earth eight eighth
enough exercise experience experiment extreme famous favourite February forward forwards fruit grammar group guard guide heard heart height
history imagine increase important interest island knowledge learn length library material medicine mention minute natural naughty notice
occasion occasionally often opposite ordinary particular peculiar perhaps popular position possess possession possible potatoes pressure
probably promise purpose quarter question recent regular reign remember sentence separate special straight strange strength suppose surprise
therefore though although thought through various weight woman women`.split(/\s+/)

export const YEAR_5_6 = `accommodate accompany according achieve aggressive amateur ancient apparent appreciate attached available average awkward
bargain bruise category cemetery committee communicate community competition conscience conscious controversy convenience correspond criticise
curiosity definite desperate determined develop dictionary disastrous embarrass environment equip equipped equipment especially exaggerate excellent
existence explanation familiar foreign forty frequently government guarantee harass hindrance identity immediate immediately individual interfere
interrupt language leisure lightning marvellous mischievous muscle necessary neighbour nuisance occupy occur opportunity parliament persuade
physical prejudice privilege profession programme pronunciation queue recognise recommend relevant restaurant rhyme rhythm sacrifice secretary
shoulder signature sincere sincerely soldier stomach sufficient suggest symbol system temperature thorough twelfth variety vegetable vehicle
yacht`.split(/\s+/)

/** Common exception words for Years 1 and 2. The one-letter words "a" and "I" are left out, as there is nothing to rebuild. */
export const COMMON_WORDS = `the do to today of said says are were was is his has you your they be he me she we no go so by my here there where
love come some one once ask friend school put push pull full house our
door floor poor because find kind mind behind child children wild climb most only both old cold gold hold told every everybody even great break
steak pretty beautiful after fast last past father class grass pass plant path bath hour move prove improve sure sugar eye could should would who
whole any many clothes busy people water again half money Mr Mrs parents Christmas`.split(/\s+/)

/** Everyday words that adults often misspell, chosen for this game. Each one is in at least one of ADULT_SOURCES. */
export const GROWN_UPS = `acceptable accommodation acknowledgement acquaintance acquiesce adolescent advantageous aesthetic aggression allegiance analysis anonymous anxiety
appalling apparatus archaeology arctic assassin asthma auxiliary bankruptcy battalion benefited bouquet broccoli bureaucracy caffeine camouflage
cancellation catalogue catastrophe cauliflower changeable chauffeur coincidence colleague colonel colossal column commemorate commitment conceit
condemn connoisseur conscientious consensus correspondence counterfeit courageous courteous croissant cuisine debris deceive definitely descend
descendant desiccated desperately diarrhoea dilemma disappoint discipline dissatisfied eccentric ecstasy eligible embarrassment enthusiastic
entrepreneur etiquette exaggeration exhilarating extraordinary extravagant facetious fascinating fiery fluorescent forfeit fulfil fulfilment gauge
gorgeous haemorrhage handkerchief harassment hierarchy humorous hygiene hypocrisy illegible independent indict indispensable ingenious inoculate
irrelevant irresistible jeopardy jewellery kaleidoscope knowledgeable labyrinth liaison licence lieutenant magnificent maintenance manoeuvre
mathematics mayonnaise medieval meringue millennium minuscule miscellaneous misspell mnemonic mortgage noticeable obsolete occurrence omission
outrageous parallel paraphernalia perceive permissible perseverance persistent pharaoh phenomenon picturesque plagiarism playwright pneumonia
precede prestigious procedure psychology publicly pursue quarantine questionnaire raspberry receipt reconnaissance refrigerator rehearsal
reminisce rendezvous repertoire repetition reservoir resistance rheumatism rhinoceros rhubarb ridiculous sabotage satellite schedule scissors
seize sergeant siege sieve silhouette simultaneous skilful souvenir sovereign spontaneous strenuous subtle succinct superintendent supersede
surveillance susceptible symmetry synonym tattoo temporarily tranquillity tyranny ubiquitous unanimous unconscious unnecessary vaccinate vacuum
vengeance vicious vinaigrette weird wilful withhold wretched`.split(/\s+/)

/** Harder words, added to the grown-ups list to make the expert one. */
export const EXPERT_EXTRAS = `annihilate bouillon bourgeois camaraderie catarrh chrysanthemum convalescence dachshund diaphragm dichotomy effervescent epitome exacerbate
extraterrestrial fuchsia hieroglyphics idiosyncrasy impresario inconceivable innocuous isthmus lacquer leprechaun liquefy mausoleum millinery
moccasin onomatopoeia ophthalmologist paralysed phlegm pneumatic poinsettia prerogative pseudonym pterodactyl quintessential rarefied requiem
rhetorical rhododendron sacrilegious soliloquy subpoena surreptitious synchronous unparalleled vacillate vignette xylophone`.split(/\s+/)

/** Records of real misspellings that the two lists above were checked against. */
export const ADULT_SOURCES = [
  { name: 'Wikipedia’s commonly misspelled words', url: 'https://en.wikipedia.org/wiki/Commonly_misspelled_English_words' },
  { name: 'Birkbeck spelling error corpus', url: 'https://titan.dcs.bbk.ac.uk/~roger/corpora.html' },
  { name: 'codespell', url: 'https://github.com/codespell-project/codespell' },
]
