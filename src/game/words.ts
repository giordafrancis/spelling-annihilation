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
