import type { Specialty } from "./speechService";
import type { Provider } from "./directory";

type Pair = [string, string];
const preparation: Record<Specialty, Pair> = {
  "General Physician": [
    "त्रास कधी सुरू झाला ते लिहून ठेवा आणि चालू औषधांची यादी सोबत घ्या.",
    "Note when the symptoms began and bring a list of your medicines.",
  ],
  Orthopaedic: [
    "त्रास कुठे होतो आणि कोणत्या हालचालींनी तो वाढतो हे लिहून ठेवा.",
    "Note where you feel discomfort and which movements make it worse.",
  ],
  Ophthalmologist: [
    "कोणत्या डोळ्याला त्रास होतो आणि तो कधी सुरू झाला हे नोंदवा.",
    "Note which eye is affected and when the change began.",
  ],
  Cardiologist: [
    "त्रास कधी होतो आणि किती वेळ टिकतो हे नोंदवा. चालू औषधांची यादी सोबत घ्या.",
    "Note when the symptoms occur and how long they last. Bring your medication list.",
  ],
  Dermatologist: [
    "त्वचेवर बदल प्रथम कुठे दिसला आणि तो कसा बदलला ते नोंदवा.",
    "Note where the skin changes began and how they have changed.",
  ],
  ENT: [
    "त्रास कानात, नाकात की घशात आहे आणि तो कधी सुरू झाला ते लिहून ठेवा.",
    "Note whether the symptoms affect your ears, nose or throat and when they started.",
  ],
  Gynaecologist: [
    "त्रास कधी सुरू झाला ते नोंदवा. आधीचे संबंधित अहवाल सोबत घ्या.",
    "Note when the symptoms began and bring any relevant reports.",
  ],
  Paediatrician: [
    "मुलाचे वय, त्रास कधी सुरू झाला आणि चालू औषधे यांची नोंद ठेवा.",
    "Note the child’s age, when symptoms began and any medicines they take.",
  ],
  Dentist: [
    "तोंडात नेमका कुठे त्रास होतो आणि तो कशाने वाढतो हे नोंदवा.",
    "Note where in your mouth you feel discomfort and what makes it worse.",
  ],
};

// Only use known specialty labels and directory records in the spoken answer.
export function recommendation(
  specialty: Specialty,
  uncertain: boolean,
  area: number,
  areas: string[][],
  rows: Provider[],
) {
  const local = rows.filter((row) => row.area === area);
  const match = local[0] ?? rows[0];
  const next: Pair = uncertain
    ? [
        "त्रासाचे वर्णन स्पष्ट नसल्याने विशिष्ट शाखा सुचवता आली नाही. सुरुवातीला जनरल फिजिशियनशी संपर्क करा.",
        "The description was too broad to match a specialist. A general physician is a starting point.",
      ]
    : preparation[specialty];
  const availability: Pair = match
    ? [
        `${local.length ? "" : areas[area][0] + " येथे नोंद नाही. "}${areas[match.area][0]} येथे ${match.name[0]} यांची नोंद आहे. भेटीसाठी प्रोफाइल उघडा आणि क्लिनिकची वेळ फोनवर तपासा.`,
        `${local.length ? "" : "No listings in " + areas[area][1] + ". "}${match.name[1]} is listed in ${areas[match.area][1]}. Open the profile to book or call to confirm clinic hours.`,
      ]
    : [
        "कात्रज आणि बिबवेवाडीमध्ये या शाखेची नोंद नाही. जवळच्या क्लिनिकशी संपर्क करून या शाखेच्या डॉक्टरांची माहिती घ्या.",
        "No matching listings in Katraj or Bibwewadi. Contact a nearby clinic for help finding this specialty.",
      ];
  return { match, next, availability, localCount: local.length };
}
