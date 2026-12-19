import { describe, expect, it } from 'vitest';
import {
  extractMaharashtraLocation,
  mapSymptomByKeywords,
  parseSpecialtyMappingJson,
} from '../specialtyFallback.js';

describe('specialtyFallback (Marathi, Minglish & English keyword mapping)', () => {
  it('maps Marathi knee pain to Orthopaedic', () => {
    const result = mapSymptomByKeywords('माझ्या गुडघ्यात दुखत आहे');
    expect(result.specialty).toBe('Orthopaedic');
    expect(result.confidence).toBeGreaterThanOrEqual(0.7);
  });

  it('maps Marathi eye irritation to Ophthalmologist', () => {
    const result = mapSymptomByKeywords('डोळ्यांत जळजळ होते');
    expect(result.specialty).toBe('Ophthalmologist');
  });

  it('maps Minglish fever and cough to General Physician', () => {
    const result = mapSymptomByKeywords('मला 2 दिवसांपासून fever आणि cough आहे');
    expect(result.specialty).toBe('General Physician');
  });

  it('maps remaining standard specialties accurately', () => {
    expect(mapSymptomByKeywords('माझे बीपी खूप वाढले आहे आणि धडधड होते').specialty).toBe(
      'Cardiologist'
    );
    expect(mapSymptomByKeywords('अंगाला खूप खाज येते आणि पुरळ उठलेत').specialty).toBe(
      'Dermatologist'
    );
    expect(mapSymptomByKeywords('कानात दुखते आणि घसा खवखवतो').specialty).toBe('ENT');
    expect(mapSymptomByKeywords('मासिक पाळी वेळेवर येत नाही').specialty).toBe('Gynaecologist');
    expect(mapSymptomByKeywords('माझ्या बाळाला ताप आला आहे').specialty).toBe('Paediatrician');
    expect(mapSymptomByKeywords('दात दुखतो आणि हिरड्या सुजल्या आहेत').specialty).toBe('Dentist');
  });

  it('does not confuse ASCII substrings like "ear" inside "heart"', () => {
    const result = mapSymptomByKeywords('heart palpitations');
    expect(result.specialty).toBe('Cardiologist');
  });

  it('extracts Maharashtra cities and localities in Marathi and English', () => {
    expect(extractMaharashtraLocation('पुण्यात गुडघ्याचे डॉक्टर सांगा')).toBe('Pune');
    expect(extractMaharashtraLocation('मला कोथरूड मध्ये डॉक्टर हवा')).toBe('Kothrud');
    expect(extractMaharashtraLocation('Looking for ENT doctor in Dadar')).toBe('Dadar');
    expect(extractMaharashtraLocation('नाशिक मधले डोळ्यांचे डॉक्टर')).toBe('Nashik');
    expect(extractMaharashtraLocation('डोकेदुखी आहे')).toBeNull();
  });

  it('extracts location together with specialty mapping', () => {
    const result = mapSymptomByKeywords('माझ्या गुडघ्यात दुखत आहे पुण्यात');
    expect(result.specialty).toBe('Orthopaedic');
    expect(result.extractedLocation).toBe('Pune');
  });
});

describe('parseSpecialtyMappingJson (strict non-diagnostic JSON parser)', () => {
  it('parses valid strict JSON response', () => {
    const parsed = parseSpecialtyMappingJson(
      '{"specialty":"Orthopaedic","extractedLocation":"Pune","confidence":0.93}'
    );
    expect(parsed).toEqual({
      specialty: 'Orthopaedic',
      extractedLocation: 'Pune',
      confidence: 0.93,
    });
  });

  it('strips markdown code fences if returned by LLM', () => {
    const parsed = parseSpecialtyMappingJson(
      '```json\n{"specialty":"Ophthalmologist","extractedLocation":null,"confidence":0.88}\n```'
    );
    expect(parsed).toEqual({
      specialty: 'Ophthalmologist',
      extractedLocation: null,
      confidence: 0.88,
    });
  });

  it('rejects unknown specialties or non-JSON diagnostic prose', () => {
    expect(
      parseSpecialtyMappingJson(
        '{"specialty":"Witch Doctor","extractedLocation":null,"confidence":0.9}'
      )
    ).toBeNull();
    expect(parseSpecialtyMappingJson('You might have flu, take paracetamol.')).toBeNull();
  });
});
