// Saved tutor hints, used when the AI tutor cannot answer (offline, not set up, busy). Three per experiment, in English,
// Kannada and Hindi. Matching is by keywords (any language). Please have teachers proof-read the Kannada and Hindi text.
const H = (id, keywords, en, kn, hi) => ({ id, keywords, text: { en, kn, hi } });

export const HINTS = {
  'ohms-law': [
    H('idea', ['formula', 'law', 'ohm', 'voltage', 'current', 'resistance', 'proportional', 'increase', 'why', 'ವೋಲ್ಟೇಜ್', 'ಪ್ರವಾಹ', 'ನಿಯಮ', 'सूत्र', 'धारा', 'वोल्टेज', 'नियम'],
      "Ohm's law: V = I × R. For a fixed resistance, the current is directly proportional to the voltage, so doubling the voltage doubles the current. The ratio V ÷ I stays the same and equals the resistance.",
      'ಓಮ್ ನಿಯಮ: V = I × R. ಪ್ರತಿರೋಧ ಸ್ಥಿರವಾಗಿದ್ದರೆ ಪ್ರವಾಹ ವೋಲ್ಟೇಜ್‌ಗೆ ನೇರ ಅನುಪಾತದಲ್ಲಿರುತ್ತದೆ, ಆದ್ದರಿಂದ ವೋಲ್ಟೇಜ್ ದುಪ್ಪಟ್ಟಾದರೆ ಪ್ರವಾಹವೂ ದುಪ್ಪಟ್ಟು. V ÷ I ಅನುಪಾತ ಬದಲಾಗದೆ ಪ್ರತಿರೋಧಕ್ಕೆ ಸಮ.',
      'ओम का नियम: V = I × R। प्रतिरोध स्थिर हो तो धारा वोल्टेज के सीधे समानुपाती होती है, इसलिए वोल्टेज दोगुना करने पर धारा भी दोगुनी हो जाती है। अनुपात V ÷ I वही रहता है और प्रतिरोध के बराबर होता है।'),
    H('tip', ['record', 'reading', 'readings', 'press', 'switch', 'how do i', 'ರೆಕಾರ್ಡ್', 'ಓದುವಿಕೆ', 'ದಾಖಲಿಸಿ', 'रिकॉर्ड', 'पाठ्यांक', 'स्विच'],
      'Before you press Record, close the switch and set the voltage above 0 V. With the switch open there is no current, so the reading would be zero. Record at least three different voltages.',
      'ರೆಕಾರ್ಡ್ ಒತ್ತುವ ಮೊದಲು ಸ್ವಿಚ್ ಮುಚ್ಚಿ ಮತ್ತು ವೋಲ್ಟೇಜ್ ಅನ್ನು 0 V ಗಿಂತ ಹೆಚ್ಚು ಇರಿಸಿ. ಸ್ವಿಚ್ ತೆರೆದಿದ್ದರೆ ಪ್ರವಾಹ ಇರುವುದಿಲ್ಲ, ಓದುವಿಕೆ ಸೊನ್ನೆ ಆಗುತ್ತದೆ. ಕನಿಷ್ಠ ಮೂರು ಬೇರೆ ವೋಲ್ಟೇಜ್‌ಗಳನ್ನು ದಾಖಲಿಸಿ.',
      'रिकॉर्ड दबाने से पहले स्विच बंद करें और वोल्टेज 0 V से अधिक रखें। स्विच खुला हो तो धारा नहीं होती और पाठ्यांक शून्य आएगा। कम से कम तीन अलग वोल्टेज दर्ज करें।'),
    H('graph', ['graph', 'slope', 'line', 'straight', 'plot', 'ಗ್ರಾಫ್', 'ಇಳಿಜಾರು', 'ರೇಖೆ', 'ग्राफ', 'ढाल', 'रेखा'],
      'The V-I graph is a straight line through the origin. Its slope is the resistance R = V ÷ I. If the line bends, check that R and the temperature did not change.',
      'V-I ಗ್ರಾಫ್ ಮೂಲಬಿಂದುವಿನ ಮೂಲಕ ಹಾದುಹೋಗುವ ನೇರ ರೇಖೆ. ಅದರ ಇಳಿಜಾರೇ ಪ್ರತಿರೋಧ R = V ÷ I. ರೇಖೆ ಬಾಗಿದರೆ R ಅಥವಾ ತಾಪಮಾನ ಬದಲಾಗಿಲ್ಲವೇ ಎಂದು ಪರಿಶೀಲಿಸಿ.',
      'V-I ग्राफ मूल बिंदु से गुजरने वाली सीधी रेखा होता है। उसका ढाल ही प्रतिरोध R = V ÷ I है। यदि रेखा मुड़े तो जाँचें कि R या ताप तो नहीं बदला।'),
  ],

  'simple-pendulum': [
    H('idea', ['formula', 'period', 'length', 'mass', 'square', 'longer', 'why', 'ಆವರ್ತ', 'ಉದ್ದ', 'सूत्र', 'आवर्त', 'लंबाई'],
      'The time period is T = 2π√(L ÷ g). It depends on the length L and gravity g, not on the mass of the bob. A longer pendulum swings more slowly: four times the length gives twice the time period.',
      'ಆವರ್ತಕಾಲ T = 2π√(L ÷ g). ಇದು ಉದ್ದ L ಮತ್ತು ಗುರುತ್ವ g ಮೇಲೆ ಅವಲಂಬಿತ, ಗೋಲದ ರಾಶಿಯ ಮೇಲೆ ಅಲ್ಲ. ಉದ್ದವಾದ ಲೋಲಕ ನಿಧಾನವಾಗಿ ತೂಗುತ್ತದೆ: ಉದ್ದ ನಾಲ್ಕು ಪಟ್ಟಾದರೆ ಆವರ್ತಕಾಲ ಎರಡು ಪಟ್ಟಾಗುತ್ತದೆ.',
      'आवर्तकाल T = 2π√(L ÷ g) होता है। यह लंबाई L और गुरुत्व g पर निर्भर है, गोलक के द्रव्यमान पर नहीं। लंबा लोलक धीरे झूलता है: लंबाई चार गुनी करने पर आवर्तकाल दोगुना हो जाता है।'),
    H('tip', ['stopwatch', 'time', 'measure', 'oscillation', 'oscillations', 'how', 'angle', 'ಸ್ಟಾಪ್‌ವಾಚ್', 'ಅಳೆ', 'स्टॉपवॉच', 'नाप', 'record'],
      'Measure the time for 20 oscillations and divide by 20; this reduces your timing error. Keep the swing angle small, less than 15°, and start the stopwatch when the bob passes the middle point.',
      '20 ಆಂದೋಲನಗಳ ಸಮಯ ಅಳೆದು 20 ರಿಂದ ಭಾಗಿಸಿ; ಇದರಿಂದ ಸಮಯದ ದೋಷ ಕಡಿಮೆಯಾಗುತ್ತದೆ. ಕೋನವನ್ನು 15° ಗಿಂತ ಕಡಿಮೆ ಇರಿಸಿ ಮತ್ತು ಗೋಲ ಮಧ್ಯಬಿಂದು ದಾಟುವಾಗ ಸ್ಟಾಪ್‌ವಾಚ್ ಆರಂಭಿಸಿ.',
      '20 दोलनों का समय नापकर 20 से भाग दें; इससे समय की त्रुटि कम होती है। झूले का कोण 15° से कम रखें और गोलक के मध्य बिंदु से गुजरते समय स्टॉपवॉच शुरू करें।'),
    H('moon', ['moon', 'gravity', 'space', 'planet', 'earth', 'ಚಂದ್ರ', 'ಗುರುತ್ವ', 'चंद्रमा', 'गुरुत्व'],
      "On the Moon, gravity g is about 1.6 m/s², roughly one sixth of Earth's. Because T = 2π√(L ÷ g), the same pendulum would swing about 2.5 times more slowly there. The mass of the bob would still not matter.",
      'ಚಂದ್ರನ ಮೇಲೆ ಗುರುತ್ವ g ಸುಮಾರು 1.6 ಮೀ/ಸೆ², ಭೂಮಿಯ ಸುಮಾರು ಆರನೇ ಒಂದು ಭಾಗ. T = 2π√(L ÷ g) ಆದ್ದರಿಂದ ಅದೇ ಲೋಲಕ ಅಲ್ಲಿ ಸುಮಾರು 2.5 ಪಟ್ಟು ನಿಧಾನವಾಗಿ ತೂಗುತ್ತದೆ. ಗೋಲದ ರಾಶಿ ಆಗಲೂ ಮುಖ್ಯವಲ್ಲ.',
      'चंद्रमा पर गुरुत्व g लगभग 1.6 मी/से² है, पृथ्वी का लगभग छठा भाग। T = 2π√(L ÷ g) होने से वही लोलक वहाँ लगभग 2.5 गुना धीरे झूलेगा। गोलक का द्रव्यमान तब भी मायने नहीं रखेगा।'),
  ],

  'laws-of-reflection': [
    H('idea', ['law', 'laws', 'reflection', 'angle', 'equal', 'normal', 'formula', 'why', 'ನಿಯಮ', 'ಕೋನ', 'नियम', 'कोण', 'परावर्तन'],
      'Law 1: the incident ray, the reflected ray and the normal lie in one plane. Law 2: the angle of incidence equals the angle of reflection (∠i = ∠r). Both angles are measured from the normal, not from the mirror.',
      'ನಿಯಮ 1: ಆಪತನ ಕಿರಣ, ಪ್ರತಿಫಲಿತ ಕಿರಣ ಮತ್ತು ಲಂಬ ಒಂದೇ ತಲದಲ್ಲಿರುತ್ತವೆ. ನಿಯಮ 2: ಆಪತನ ಕೋನ ಪ್ರತಿಫಲನ ಕೋನಕ್ಕೆ ಸಮ (∠i = ∠r). ಎರಡೂ ಕೋನಗಳನ್ನು ದರ್ಪಣದಿಂದಲ್ಲ, ಲಂಬದಿಂದ ಅಳೆಯಬೇಕು.',
      'नियम 1: आपतित किरण, परावर्तित किरण और अभिलंब एक ही तल में होते हैं। नियम 2: आपतन कोण परावर्तन कोण के बराबर होता है (∠i = ∠r)। दोनों कोण दर्पण से नहीं, अभिलंब से नापे जाते हैं।'),
    H('tip', ['measure', 'protractor', 'how', 'record', 'readings', 'difference', 'ಅಳೆ', 'ಪ್ರೊಟ್ರಾಕ್ಟರ್', 'नाप', 'चाँदा'],
      "Measure both angles from the normal (the dashed line at 90° to the mirror). If your two angles differ by a few degrees, check where you placed the protractor's zero.",
      'ಎರಡೂ ಕೋನಗಳನ್ನು ಲಂಬದಿಂದ (ದರ್ಪಣಕ್ಕೆ 90° ಇರುವ ಚುಕ್ಕಿ ರೇಖೆ) ಅಳೆಯಿರಿ. ನಿಮ್ಮ ಎರಡು ಕೋನಗಳಲ್ಲಿ ಕೆಲವು ಡಿಗ್ರಿ ವ್ಯತ್ಯಾಸವಿದ್ದರೆ ಪ್ರೊಟ್ರಾಕ್ಟರ್‌ನ ಸೊನ್ನೆಯನ್ನು ಎಲ್ಲಿ ಇಟ್ಟಿದ್ದೀರಿ ಎಂದು ಪರಿಶೀಲಿಸಿ.',
      'दोनों कोण अभिलंब (दर्पण से 90° पर बिंदुदार रेखा) से नापें। यदि आपके दोनों कोणों में कुछ अंश का अंतर है तो जाँचें कि चाँदे का शून्य कहाँ रखा था।'),
    H('image', ['image', 'virtual', 'real', 'mirror', 'screen', 'size', 'ಪ್ರತಿಬಿಂಬ', 'ಮಿಥ್ಯಾ', 'प्रतिबिंब', 'आभासी'],
      'A plane mirror forms a virtual image: it cannot be caught on a screen. It is upright, the same size as the object, and as far behind the mirror as the object is in front. Left and right appear swapped.',
      'ಸಮತಲ ದರ್ಪಣ ಮಿಥ್ಯಾ ಪ್ರತಿಬಿಂಬ ಮೂಡಿಸುತ್ತದೆ: ಅದನ್ನು ಪರದೆಯ ಮೇಲೆ ಹಿಡಿಯಲಾಗದು. ಅದು ನೆಟ್ಟಗಿದ್ದು ವಸ್ತುವಿನಷ್ಟೇ ಗಾತ್ರದ್ದು, ವಸ್ತು ದರ್ಪಣದ ಮುಂದೆ ಇರುವಷ್ಟೇ ದೂರ ಹಿಂದೆ ಕಾಣುತ್ತದೆ. ಎಡ-ಬಲ ಅದಲು ಬದಲಾಗಿ ಕಾಣುತ್ತದೆ.',
      'समतल दर्पण आभासी प्रतिबिंब बनाता है: उसे पर्दे पर नहीं पकड़ा जा सकता। वह सीधा, वस्तु के बराबर आकार का और दर्पण के पीछे उतनी ही दूरी पर दिखता है जितनी दूरी पर वस्तु आगे है। बाएँ-दाएँ आपस में बदले दिखते हैं।'),
  ],

  'acid-base-indicators': [
    H('idea', ['indicator', 'litmus', 'phenolphthalein', 'methyl', 'acid', 'base', 'why', 'ಸೂಚಕ', 'ಲಿಟ್ಮಸ್', 'ಆಮ್ಲ', 'सूचक', 'लिटमस', 'अम्ल'],
      'An indicator changes colour depending on whether a solution is an acid or a base. Litmus: acids turn blue litmus red, bases turn red litmus blue. Phenolphthalein is colourless in acids and pink in bases; methyl orange is red in acids and yellow in bases.',
      'ಸೂಚಕ ದ್ರಾವಣ ಆಮ್ಲವೋ ಪ್ರತ್ಯಾಮ್ಲವೋ ಎಂಬುದರ ಮೇಲೆ ಬಣ್ಣ ಬದಲಿಸುತ್ತದೆ. ಲಿಟ್ಮಸ್: ಆಮ್ಲ ನೀಲಿ ಲಿಟ್ಮಸ್ ಅನ್ನು ಕೆಂಪಾಗಿಸುತ್ತದೆ, ಪ್ರತ್ಯಾಮ್ಲ ಕೆಂಪು ಲಿಟ್ಮಸ್ ಅನ್ನು ನೀಲಿಯಾಗಿಸುತ್ತದೆ. ಫಿನಾಲ್ಫ್ತಲೀನ್ ಆಮ್ಲದಲ್ಲಿ ಬಣ್ಣರಹಿತ, ಪ್ರತ್ಯಾಮ್ಲದಲ್ಲಿ ಗುಲಾಬಿ; ಮೀಥೈಲ್ ಆರೆಂಜ್ ಆಮ್ಲದಲ್ಲಿ ಕೆಂಪು, ಪ್ರತ್ಯಾಮ್ಲದಲ್ಲಿ ಹಳದಿ.',
      'सूचक का रंग इस पर निर्भर करता है कि विलयन अम्लीय है या क्षारीय। लिटमस: अम्ल नीले लिटमस को लाल करता है, क्षार लाल लिटमस को नीला करता है। फिनॉलफ्थेलीन अम्ल में रंगहीन और क्षार में गुलाबी होता है; मेथिल ऑरेंज अम्ल में लाल और क्षार में पीला होता है।'),
    H('tip', ['drops', 'how many', 'test tube', 'clean', 'use', 'how', 'sample', 'ಹನಿ', 'ನಳಿಕೆ', 'बूँद', 'परखनली'],
      'Use only 2 or 3 drops of indicator and a clean test tube for every sample. Too much indicator, or leftover liquid from before, can hide or change the colour you are trying to read.',
      'ಪ್ರತಿ ಮಾದರಿಗೂ ಸೂಚಕದ 2-3 ಹನಿ ಮತ್ತು ಸ್ವಚ್ಛ ಪರೀಕ್ಷಾ ನಳಿಕೆ ಬಳಸಿ. ಹೆಚ್ಚು ಸೂಚಕ ಅಥವಾ ಹಿಂದಿನ ದ್ರವದ ಉಳಿಕೆ ನೀವು ಓದಬೇಕಾದ ಬಣ್ಣವನ್ನು ಮರೆಮಾಡಬಹುದು ಅಥವಾ ಬದಲಿಸಬಹುದು.',
      'हर नमूने के लिए सूचक की केवल 2-3 बूँदें और साफ़ परखनली इस्तेमाल करें। अधिक सूचक या पहले के द्रव का बचा अंश उस रंग को छिपा या बदल सकता है जिसे आप पढ़ना चाहते हैं।'),
    H('colour', ['colour', 'color', 'pink', 'colourless', 'wrong', 'chart', 'ಬಣ್ಣ', 'ಗುಲಾಬಿ', 'रंग', 'गुलाबी'],
      'If the colour looks wrong, compare it with the chart for that indicator. Phenolphthalein only turns pink in a base, so it stays colourless in vinegar, lemon juice and pure water.',
      'ಬಣ್ಣ ತಪ್ಪಾಗಿ ಕಂಡರೆ ಆ ಸೂಚಕದ ಚಾರ್ಟ್‌ನೊಂದಿಗೆ ಹೋಲಿಸಿ. ಫಿನಾಲ್ಫ್ತಲೀನ್ ಪ್ರತ್ಯಾಮ್ಲದಲ್ಲಿ ಮಾತ್ರ ಗುಲಾಬಿ ಆಗುತ್ತದೆ, ಆದ್ದರಿಂದ ವಿನೆಗರ್, ನಿಂಬೆ ರಸ ಮತ್ತು ಶುದ್ಧ ನೀರಿನಲ್ಲಿ ಬಣ್ಣರಹಿತವಾಗಿರುತ್ತದೆ.',
      'यदि रंग गलत लगे तो उस सूचक के चार्ट से मिलान करें। फिनॉलफ्थेलीन केवल क्षार में गुलाबी होता है, इसलिए सिरके, नींबू के रस और शुद्ध जल में रंगहीन रहता है।'),
  ],

  'ph-scale': [
    H('idea', ['ph', 'scale', 'acidic', 'basic', 'neutral', 'strong', 'meaning', 'why', 'ಮಾಪಕ', 'ಆಮ್ಲೀಯ', 'पैमाना', 'अम्लीय'],
      'The pH scale runs from 0 to 14. Below 7 is acidic, 7 is neutral (pure water) and above 7 is basic. The smaller the pH, the stronger the acid.',
      'pH ಮಾಪಕ 0 ರಿಂದ 14 ರವರೆಗೆ ಇದೆ. 7 ಕ್ಕಿಂತ ಕಡಿಮೆ ಆಮ್ಲೀಯ, 7 ತಟಸ್ಥ (ಶುದ್ಧ ನೀರು), 7 ಕ್ಕಿಂತ ಹೆಚ್ಚು ಪ್ರತ್ಯಾಮ್ಲೀಯ. pH ಕಡಿಮೆಯಾದಷ್ಟೂ ಆಮ್ಲ ಪ್ರಬಲ.',
      'pH पैमाना 0 से 14 तक होता है। 7 से कम अम्लीय, 7 उदासीन (शुद्ध जल) और 7 से अधिक क्षारीय। pH जितना कम, अम्ल उतना प्रबल।'),
    H('tip', ['colour', 'color', 'chart', 'match', 'record', 'how', 'measure', 'ಬಣ್ಣ', 'ಚಾರ್ಟ್', 'रंग', 'चार्ट'],
      'Compare the colour of the solution with the pH colour chart, not with your memory of colours. Match it to the nearest colour and write the pH as an approximate value.',
      'ದ್ರಾವಣದ ಬಣ್ಣವನ್ನು ನಿಮ್ಮ ನೆನಪಿನ ಬಣ್ಣದೊಂದಿಗಲ್ಲ, pH ಬಣ್ಣದ ಚಾರ್ಟ್‌ನೊಂದಿಗೆ ಹೋಲಿಸಿ. ಹತ್ತಿರದ ಬಣ್ಣಕ್ಕೆ ಹೊಂದಿಸಿ, pH ಅನ್ನು ಅಂದಾಜು ಮೌಲ್ಯವಾಗಿ ಬರೆಯಿರಿ.',
      'विलयन के रंग की तुलना अपनी याद के रंग से नहीं, pH रंग चार्ट से करें। सबसे निकट के रंग से मिलाएँ और pH को लगभग मान के रूप में लिखें।'),
    H('log', ['times', 'ten', 'difference', 'compare', 'more acidic', 'ions', 'h+', 'ಪಟ್ಟು', 'ಅಯಾನು', 'गुना', 'आयन'],
      'Each step on the pH scale is a factor of ten. A solution with pH 3 has 10 times more H⁺ ions than pH 4 and 100 times more than pH 5. So a small change in pH is a big change in acidity.',
      'pH ಮಾಪಕದ ಪ್ರತಿ ಹಂತ ಹತ್ತು ಪಟ್ಟು. pH 3 ದ್ರಾವಣದಲ್ಲಿ pH 4 ಕ್ಕಿಂತ 10 ಪಟ್ಟು ಮತ್ತು pH 5 ಕ್ಕಿಂತ 100 ಪಟ್ಟು ಹೆಚ್ಚು H⁺ ಅಯಾನುಗಳಿವೆ. ಆದ್ದರಿಂದ pH ನಲ್ಲಿ ಸಣ್ಣ ಬದಲಾವಣೆ ಆಮ್ಲೀಯತೆಯಲ್ಲಿ ದೊಡ್ಡ ಬದಲಾವಣೆ.',
      'pH पैमाने का हर चरण दस गुने का अंतर है। pH 3 वाले विलयन में pH 4 से 10 गुना और pH 5 से 100 गुना अधिक H⁺ आयन होते हैं। इसलिए pH में छोटा बदलाव अम्लता में बड़ा बदलाव है।'),
  ],

  'separation-of-mixtures': [
    H('idea', ['method', 'which', 'choose', 'separate', 'mixture', 'filter', 'evaporate', 'magnet', 'ವಿಧಾನ', 'ಮಿಶ್ರಣ', 'विधि', 'मिश्रण'],
      'Choose the method from the property that differs: sand does not dissolve (filter), salt dissolves but stays when water evaporates (evaporate), iron is magnetic (magnet), ammonium chloride sublimes (heat), oil does not mix with water (separating funnel).',
      'ಭಿನ್ನವಾಗಿರುವ ಗುಣದಿಂದ ವಿಧಾನ ಆರಿಸಿ: ಮರಳು ಕರಗುವುದಿಲ್ಲ (ಶೋಧನೆ), ಉಪ್ಪು ಕರಗುತ್ತದೆ ಆದರೆ ನೀರು ಆವಿಯಾದಾಗ ಉಳಿಯುತ್ತದೆ (ಆವಿಯಾಗಿಸುವುದು), ಕಬ್ಬಿಣ ಕಾಂತೀಯ (ಆಯಸ್ಕಾಂತ), ಅಮೋನಿಯಂ ಕ್ಲೋರೈಡ್ ಉತ್ಪತನವಾಗುತ್ತದೆ (ಬಿಸಿ ಮಾಡಿ), ಎಣ್ಣೆ ನೀರಿನೊಂದಿಗೆ ಬೆರೆಯುವುದಿಲ್ಲ (ಬೇರ್ಪಡಿಸುವ ಫನಲ್).',
      'जिस गुण में अंतर हो उससे विधि चुनें: रेत घुलती नहीं (निस्यंदन), नमक घुलता है पर पानी उड़ने पर बचता है (वाष्पीकरण), लोहा चुंबकीय है (चुंबक), अमोनियम क्लोराइड उर्ध्वपातित होता है (गर्म करें), तेल पानी में नहीं मिलता (पृथक्करण कीप)।'),
    H('tip', ['how', 'start', 'first', 'hint', 'stuck', 'begin', 'record', 'ಹೇಗೆ', 'ಮೊದಲು', 'कैसे', 'पहले'],
      'Before you choose a method, write down what each part of the mixture is like: does it dissolve, is it magnetic, does it float, is it heavy or light? Then pick the method that uses one of those differences.',
      'ವಿಧಾನ ಆರಿಸುವ ಮೊದಲು ಮಿಶ್ರಣದ ಪ್ರತಿ ಭಾಗ ಹೇಗಿದೆ ಎಂದು ಬರೆಯಿರಿ: ಕರಗುತ್ತದೆಯೇ, ಕಾಂತೀಯವೇ, ತೇಲುತ್ತದೆಯೇ, ಭಾರವೋ ಹಗುರವೋ? ನಂತರ ಆ ವ್ಯತ್ಯಾಸಗಳಲ್ಲಿ ಒಂದನ್ನು ಬಳಸುವ ವಿಧಾನ ಆರಿಸಿ.',
      'विधि चुनने से पहले लिखें कि मिश्रण का हर भाग कैसा है: घुलता है, चुंबकीय है, तैरता है, भारी है या हल्का? फिर वह विधि चुनें जो इनमें से किसी एक अंतर का उपयोग करती हो।'),
    H('winnow', ['winnow', 'winnowing', 'husk', 'grain', 'chaff', 'sieve', 'sieving', 'ತೂರು', 'ಹೊಟ್ಟು', 'ओसाई', 'भूसी'],
      'Winnowing separates husk from grain by wind: the light husk is blown away while the heavier grain falls straight down. Sieving separates by size. Both use a difference in weight or size, not in dissolving.',
      'ತೂರುವುದು ಗಾಳಿಯಿಂದ ಹೊಟ್ಟನ್ನು ಧಾನ್ಯದಿಂದ ಬೇರ್ಪಡಿಸುತ್ತದೆ: ಹಗುರ ಹೊಟ್ಟು ಹಾರಿಹೋಗುತ್ತದೆ, ಭಾರವಾದ ಧಾನ್ಯ ನೇರವಾಗಿ ಬೀಳುತ್ತದೆ. ಜರಡಿ ಗಾತ್ರದಿಂದ ಬೇರ್ಪಡಿಸುತ್ತದೆ. ಎರಡೂ ತೂಕ ಅಥವಾ ಗಾತ್ರದ ವ್ಯತ್ಯಾಸ ಬಳಸುತ್ತವೆ, ಕರಗುವಿಕೆಯಲ್ಲ.',
      'ओसाई हवा से भूसी को अनाज से अलग करती है: हल्की भूसी उड़ जाती है और भारी अनाज सीधा नीचे गिरता है। छानना आकार के आधार पर अलग करता है। दोनों में भार या आकार का अंतर काम आता है, घुलना नहीं।'),
  ],

  'plant-cell-structure': [
    H('idea', ['plant', 'animal', 'difference', 'wall', 'chloroplast', 'nucleus', 'function', 'parts', 'ಸಸ್ಯ', 'ಕೋಶ', 'पादप', 'कोशिका'],
      'Plant cells have a cell wall, chloroplasts and a large central vacuole that animal cells do not have. Cell wall: shape and support. Chloroplast: photosynthesis. Vacuole: stores water and keeps the cell firm. Nucleus: controls the cell.',
      'ಸಸ್ಯ ಕೋಶಗಳಲ್ಲಿ ಪ್ರಾಣಿ ಕೋಶಗಳಲ್ಲಿ ಇಲ್ಲದ ಕೋಶಭಿತ್ತಿ, ಹಸಿರುಕಣ ಮತ್ತು ದೊಡ್ಡ ರಸದಾನಿ ಇರುತ್ತವೆ. ಕೋಶಭಿತ್ತಿ: ಆಕಾರ ಮತ್ತು ಆಧಾರ. ಹಸಿರುಕಣ: ದ್ಯುತಿಸಂಶ್ಲೇಷಣೆ. ರಸದಾನಿ: ನೀರು ಸಂಗ್ರಹಿಸಿ ಕೋಶವನ್ನು ಗಟ್ಟಿಯಾಗಿಸುತ್ತದೆ. ಕೇಂದ್ರಕ: ಕೋಶವನ್ನು ನಿಯಂತ್ರಿಸುತ್ತದೆ.',
      'पादप कोशिकाओं में कोशिका भित्ति, हरितलवक और बड़ी रसधानी होती है जो जंतु कोशिकाओं में नहीं होती। कोशिका भित्ति: आकार और सहारा। हरितलवक: प्रकाश संश्लेषण। रसधानी: जल संचित कर कोशिका को दृढ़ रखती है। केंद्रक: कोशिका को नियंत्रित करता है।'),
    H('tip', ['how', 'start', 'hint', 'select', 'label', 'observe', 'record', 'ಹೇಗೆ', 'ಆರಿಸಿ', 'कैसे', 'चुनें'],
      'Select each part one at a time and write one function for it in your own words. Then check your list: which parts did you find in plant cells that animal cells do not have?',
      'ಪ್ರತಿ ಭಾಗವನ್ನು ಒಂದೊಂದಾಗಿ ಆರಿಸಿ ಮತ್ತು ಅದರ ಒಂದು ಕಾರ್ಯವನ್ನು ನಿಮ್ಮದೇ ಮಾತುಗಳಲ್ಲಿ ಬರೆಯಿರಿ. ನಂತರ ನಿಮ್ಮ ಪಟ್ಟಿ ಪರಿಶೀಲಿಸಿ: ಪ್ರಾಣಿ ಕೋಶಗಳಲ್ಲಿ ಇಲ್ಲದ ಯಾವ ಭಾಗಗಳು ಸಸ್ಯ ಕೋಶಗಳಲ್ಲಿ ಸಿಕ್ಕವು?',
      'हर भाग को एक-एक करके चुनें और उसका एक कार्य अपने शब्दों में लिखें। फिर अपनी सूची जाँचें: पादप कोशिकाओं में कौन-से भाग मिले जो जंतु कोशिकाओं में नहीं होते?'),
    H('vacuole', ['vacuole', 'wilt', 'wilting', 'water', 'firm', 'turgid', 'dry', 'ರಸದಾನಿ', 'ಬಾಡು', 'रसधानी', 'मुरझा'],
      'When the large vacuole is full of water it pushes against the cell wall and the cell is firm (turgid). If the plant loses water the vacuole shrinks, the cells go soft and the plant wilts.',
      'ದೊಡ್ಡ ರಸದಾನಿ ನೀರಿನಿಂದ ತುಂಬಿದಾಗ ಕೋಶಭಿತ್ತಿಯ ಮೇಲೆ ಒತ್ತುತ್ತದೆ ಮತ್ತು ಕೋಶ ಗಟ್ಟಿಯಾಗಿರುತ್ತದೆ. ಸಸ್ಯ ನೀರು ಕಳೆದುಕೊಂಡರೆ ರಸದಾನಿ ಕುಗ್ಗಿ ಕೋಶಗಳು ಮೃದುವಾಗಿ ಗಿಡ ಬಾಡುತ್ತದೆ.',
      'जब बड़ी रसधानी पानी से भरी होती है तो वह कोशिका भित्ति पर दबाव डालती है और कोशिका दृढ़ रहती है। पौधा पानी खो दे तो रसधानी सिकुड़ती है, कोशिकाएँ नरम हो जाती हैं और पौधा मुरझा जाता है।'),
  ],

  'human-digestive-system': [
    H('idea', ['digestion', 'digest', 'food', 'stomach', 'intestine', 'enzyme', 'saliva', 'why', 'ಜೀರ್ಣ', 'ಆಹಾರ', 'पाचन', 'भोजन'],
      'Digestion breaks big food molecules into small ones the blood can absorb. Mouth: saliva starts breaking starch. Stomach: acid and pepsin digest protein. Small intestine: bile, pancreatic enzymes and absorption. Large intestine: absorbs water.',
      'ಜೀರ್ಣಕ್ರಿಯೆ ದೊಡ್ಡ ಆಹಾರ ಅಣುಗಳನ್ನು ರಕ್ತ ಹೀರಬಹುದಾದ ಸಣ್ಣ ಅಣುಗಳಾಗಿ ಒಡೆಯುತ್ತದೆ. ಬಾಯಿ: ಲಾಲಾರಸ ಪಿಷ್ಟವನ್ನು ಒಡೆಯಲು ಆರಂಭಿಸುತ್ತದೆ. ಜಠರ: ಆಮ್ಲ ಮತ್ತು ಪೆಪ್ಸಿನ್ ಪ್ರೋಟೀನ್ ಜೀರ್ಣಿಸುತ್ತವೆ. ಸಣ್ಣ ಕರುಳು: ಪಿತ್ತರಸ, ಮೇದೋಜೀರಕ ಕಿಣ್ವಗಳು ಮತ್ತು ಹೀರುವಿಕೆ. ದೊಡ್ಡ ಕರುಳು: ನೀರು ಹೀರುತ್ತದೆ.',
      'पाचन बड़े भोजन अणुओं को छोटे अणुओं में तोड़ता है जिन्हें रक्त सोख सके। मुँह: लार स्टार्च को तोड़ना शुरू करती है। आमाशय: अम्ल और पेप्सिन प्रोटीन पचाते हैं। छोटी आँत: पित्त, अग्न्याशय के एंजाइम और अवशोषण। बड़ी आँत: पानी सोखती है।'),
    H('tip', ['how', 'start', 'hint', 'follow', 'record', 'observe', 'steps', 'ಹೇಗೆ', 'ಹಿಂಬಾಲಿಸಿ', 'कैसे', 'चलें'],
      'Follow one food item from the mouth to the end and write the organ and the job done at each stop. Do the same with a second food, such as rice and then milk, and compare what is digested where.',
      'ಒಂದು ಆಹಾರ ಪದಾರ್ಥವನ್ನು ಬಾಯಿಯಿಂದ ಕೊನೆಯವರೆಗೆ ಹಿಂಬಾಲಿಸಿ, ಪ್ರತಿ ಹಂತದ ಅಂಗ ಮತ್ತು ಕೆಲಸವನ್ನು ಬರೆಯಿರಿ. ಅನ್ನ ಮತ್ತು ನಂತರ ಹಾಲಿನಂತಹ ಎರಡನೇ ಆಹಾರದೊಂದಿಗೂ ಹೀಗೇ ಮಾಡಿ, ಯಾವುದು ಎಲ್ಲಿ ಜೀರ್ಣವಾಗುತ್ತದೆ ಎಂದು ಹೋಲಿಸಿ.',
      'एक खाद्य पदार्थ के साथ मुँह से अंत तक चलें और हर पड़ाव पर अंग और उसका कार्य लिखें। दूसरे भोजन, जैसे चावल और फिर दूध, के साथ भी यही करें और तुलना करें कि क्या कहाँ पचता है।'),
    H('bile', ['bile', 'liver', 'fat', 'gall', 'pancreas', 'ಪಿತ್ತ', 'ಯಕೃತ್ತು', 'पित्त', 'यकृत'],
      'Bile is made by the liver and stored in the gall bladder. It does not contain enzymes; it breaks fat into tiny droplets so the enzymes of the pancreas can digest it more quickly.',
      'ಪಿತ್ತರಸವನ್ನು ಯಕೃತ್ತು ತಯಾರಿಸಿ ಪಿತ್ತಕೋಶದಲ್ಲಿ ಸಂಗ್ರಹಿಸುತ್ತದೆ. ಅದರಲ್ಲಿ ಕಿಣ್ವಗಳಿಲ್ಲ; ಅದು ಕೊಬ್ಬನ್ನು ಸಣ್ಣ ಹನಿಗಳಾಗಿ ಒಡೆಯುತ್ತದೆ, ಆಗ ಮೇದೋಜೀರಕ ಗ್ರಂಥಿಯ ಕಿಣ್ವಗಳು ಅದನ್ನು ಬೇಗ ಜೀರ್ಣಿಸುತ್ತವೆ.',
      'पित्त यकृत बनाता है और पित्ताशय में संचित रहता है। उसमें एंजाइम नहीं होते; वह वसा को छोटी बूँदों में तोड़ता है ताकि अग्न्याशय के एंजाइम उसे जल्दी पचा सकें।'),
  ],

  photosynthesis: [
    H('idea', ['photosynthesis', 'light', 'bubbles', 'oxygen', 'rate', 'intensity', 'why', 'distance', 'ದ್ಯುತಿ', 'ಬೆಳಕು', 'ಗುಳ್ಳೆ', 'प्रकाश', 'बुलबुले'],
      'Plants make food (glucose) from carbon dioxide and water using light: CO₂ + water → glucose + oxygen. More light means faster photosynthesis, so more oxygen bubbles, until another factor such as CO₂ becomes the limit.',
      'ಸಸ್ಯಗಳು ಬೆಳಕನ್ನು ಬಳಸಿ ಕಾರ್ಬನ್ ಡೈ ಆಕ್ಸೈಡ್ ಮತ್ತು ನೀರಿನಿಂದ ಆಹಾರ (ಗ್ಲೂಕೋಸ್) ತಯಾರಿಸುತ್ತವೆ: CO₂ + ನೀರು → ಗ್ಲೂಕೋಸ್ + ಆಮ್ಲಜನಕ. ಹೆಚ್ಚು ಬೆಳಕು ಎಂದರೆ ವೇಗದ ದ್ಯುತಿಸಂಶ್ಲೇಷಣೆ, ಹೆಚ್ಚು ಆಮ್ಲಜನಕ ಗುಳ್ಳೆಗಳು, CO₂ ನಂತಹ ಬೇರೆ ಅಂಶ ಮಿತಿಯಾಗುವವರೆಗೆ.',
      'पौधे प्रकाश की सहायता से कार्बन डाइऑक्साइड और पानी से भोजन (ग्लूकोज़) बनाते हैं: CO₂ + पानी → ग्लूकोज़ + ऑक्सीजन। अधिक प्रकाश का अर्थ है तेज़ प्रकाश संश्लेषण, यानी अधिक ऑक्सीजन के बुलबुले, जब तक CO₂ जैसा कोई और कारक सीमा न बन जाए।'),
    H('tip', ['count', 'counting', 'record', 'how', 'lamp', 'settle', 'minute', 'ಎಣಿಸಿ', 'ದೀಪ', 'गिन', 'दीपक'],
      'Let the plant settle for a minute after you move the lamp, then count bubbles for a full minute. Count the same way each time, and write down the lamp distance with every count.',
      'ದೀಪ ಸರಿಸಿದ ನಂತರ ಸಸ್ಯ ಒಂದು ನಿಮಿಷ ಸ್ಥಿರವಾಗಲಿ, ನಂತರ ಪೂರ್ಣ ಒಂದು ನಿಮಿಷ ಗುಳ್ಳೆ ಎಣಿಸಿ. ಪ್ರತಿ ಬಾರಿ ಒಂದೇ ರೀತಿ ಎಣಿಸಿ, ಪ್ರತಿ ಎಣಿಕೆಯೊಂದಿಗೆ ದೀಪದ ದೂರವನ್ನು ಬರೆಯಿರಿ.',
      'दीपक हटाने के बाद पौधे को एक मिनट स्थिर होने दें, फिर पूरे एक मिनट बुलबुले गिनें। हर बार एक ही तरह गिनें और हर गिनती के साथ दीपक की दूरी लिखें।'),
    H('starch', ['iodine', 'starch', 'leaf', 'blue', 'black', 'dark', 'test', 'ಅಯೋಡಿನ್', 'ಪಿಷ್ಟ', 'ಎಲೆ', 'आयोडीन', 'स्टार्च'],
      'Iodine turns blue-black when starch is present. A leaf kept in light has made glucose and stored some as starch, so it turns blue-black. A leaf kept in the dark has no new starch, so the iodine stays brown.',
      'ಪಿಷ್ಟ ಇದ್ದರೆ ಅಯೋಡಿನ್ ನೀಲಿ-ಕಪ್ಪು ಆಗುತ್ತದೆ. ಬೆಳಕಿನಲ್ಲಿದ್ದ ಎಲೆ ಗ್ಲೂಕೋಸ್ ತಯಾರಿಸಿ ಸ್ವಲ್ಪ ಪಿಷ್ಟವಾಗಿ ಸಂಗ್ರಹಿಸಿದೆ, ಆದ್ದರಿಂದ ನೀಲಿ-ಕಪ್ಪು ಆಗುತ್ತದೆ. ಕತ್ತಲೆಯಲ್ಲಿದ್ದ ಎಲೆಯಲ್ಲಿ ಹೊಸ ಪಿಷ್ಟ ಇಲ್ಲ, ಅಯೋಡಿನ್ ಕಂದು ಬಣ್ಣದಲ್ಲೇ ಇರುತ್ತದೆ.',
      'स्टार्च होने पर आयोडीन नीला-काला हो जाता है। प्रकाश में रखी पत्ती ने ग्लूकोज़ बनाकर कुछ स्टार्च के रूप में संचित किया है, इसलिए वह नीली-काली हो जाती है। अँधेरे में रखी पत्ती में नया स्टार्च नहीं है, इसलिए आयोडीन भूरा ही रहता है।'),
  ],
};

// mode "hint" gives the practical tip; "formula"/"explain_result" give the main idea; otherwise the best keyword match.
export function findHint(slug, question, lang, mode = 'chat') {
  const list = HINTS[slug];
  if (!list) return null;
  const pick = (h) => ({ id: h.id, text: h.text[lang] || h.text.en });
  if (mode === 'hint') return pick(list.find((h) => h.id === 'tip') || list[0]);
  if (mode === 'formula' || mode === 'explain_result') return pick(list[0]);
  const q = String(question || '').toLowerCase();
  let best = null;
  let bestScore = 0;
  for (const h of list) {
    const score = h.keywords.filter((k) => q.includes(k.toLowerCase())).length;
    if (score > bestScore) { best = h; bestScore = score; }
  }
  return best ? pick(best) : null;
}
