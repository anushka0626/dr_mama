import { describe, expect, it } from 'vitest';
import { checkEmergency } from '../emergencyChecker.js';

describe('checkEmergency (deterministic red-flag detector)', () => {
  it('flags Marathi chest pain as emergency 108', () => {
    const result = checkEmergency('छातीत खूप दुखत आहे');
    expect(result.isEmergency).toBe(true);
    expect(result.emergencyNumber).toBe('108');
    expect(result.emergencyMessageMr).toContain('108');
    expect(result.suggestedSpecialty).toBe('Cardiologist');
  });

  it('flags breathing trouble in Marathi and English', () => {
    expect(checkEmergency('मला श्वास घ्यायला त्रास होतोय').isEmergency).toBe(true);
    expect(checkEmergency('I have shortness of breath').isEmergency).toBe(true);
    expect(checkEmergency('My father cannot breathe properly').emergencyNumber).toBe('108');
  });

  it('flags fainting / unconsciousness in Marathi and English', () => {
    expect(checkEmergency('आजोबा बेशुद्ध पडले आहेत').isEmergency).toBe(true);
    expect(checkEmergency('चक्कर येऊन पडले').isEmergency).toBe(true);
    expect(checkEmergency('She fainted just now').isEmergency).toBe(true);
  });

  it('flags heavy bleeding in Marathi and English', () => {
    expect(checkEmergency('खूप रक्तस्त्राव होत आहे').isEmergency).toBe(true);
    expect(checkEmergency('रक्त थांबत नाही').isEmergency).toBe(true);
    expect(checkEmergency('There is heavy bleeding from the wound').isEmergency).toBe(true);
  });

  it('flags stroke signs in Marathi and English', () => {
    expect(checkEmergency('त्यांचा चेहरा वाकडा झाला आहे आणि बोलता येत नाही').isEmergency).toBe(true);
    expect(checkEmergency('अर्धांगवायू झाल्यासारखं वाटतंय').isEmergency).toBe(true);
    expect(checkEmergency('Possible stroke, slurred speech').isEmergency).toBe(true);
  });

  it('flags Minglish chest pain', () => {
    const result = checkEmergency('mala chhatit khup dukhat aahe');
    expect(result.isEmergency).toBe(true);
    expect(result.emergencyNumber).toBe('108');
  });

  it('does NOT flag routine non-emergency symptoms', () => {
    const samples = [
      'माझ्या गुडघ्यात दुखत आहे',
      'डोळ्यांत जळजळ होते',
      'मला 2 दिवसांपासून fever आणि cough आहे',
      'कानात दुखते आहे',
      'दात दुखतो',
      'mild skin rash on arm',
    ];

    for (const sample of samples) {
      const result = checkEmergency(sample);
      expect(result.isEmergency, `Unexpected emergency for: ${sample}`).toBe(false);
      expect(result.emergencyNumber).toBeNull();
      expect(result.emergencyMessageMr).toBeNull();
    }
  });
});
