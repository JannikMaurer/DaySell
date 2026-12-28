// Leere Bereiche für Sicherungen, auf die es im jeweiligen Test nicht ankommt.
import { emptyMoney } from '../src/money';
import { emptyTimer } from '../src/timer';
export const REST = { tasks: [], plans: [], vision: [], money: emptyMoney(), timer: emptyTimer(), name: '', photos: {} };
