// Leere Bereiche für Sicherungen, auf die es im jeweiligen Test nicht ankommt.
import { emptyMoney } from '../src/money';
import { emptyTimer } from '../src/timer';
import { emptyDays } from '../src/days';
export const REST = { tasks: [], plans: [], vision: [], money: emptyMoney(), timer: emptyTimer(), items: [], days: emptyDays(), name: '', photos: {} };
