import vaelun from './vaelun';
import sokomo from './sokomo';

export const CHARACTERS: any[] = [vaelun, sokomo];
export const byId = (id: string) => CHARACTERS.find(c => c.id === id);
