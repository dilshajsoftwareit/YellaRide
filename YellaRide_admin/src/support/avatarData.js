import passenger1 from './avatars/passenger-1.svg';
import passenger2 from './avatars/passenger-2.svg';
import passenger3 from './avatars/passenger-3.svg';
import passenger4 from './avatars/passenger-4.svg';
import driver1 from './avatars/driver-1.svg';
import driver2 from './avatars/driver-2.svg';
import driver3 from './avatars/driver-3.svg';
import driver4 from './avatars/driver-4.svg';
export const profileAvatar=(type,id)=>{const n=(Number(String(id).slice(-2))%4)+1;return ({passenger:[null,passenger1,passenger2,passenger3,passenger4],driver:[null,driver1,driver2,driver3,driver4]})[String(type).toLowerCase()]?.[n]||passenger1};
