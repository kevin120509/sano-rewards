import type { GroupInfo } from '../domain/types';
import { RewardIllustration } from './RewardIllustration';
export function PreviewCard(_props:{group?:Pick<GroupInfo,'name'|'prefix'|'theme'>|null;goal?:number}){return <RewardIllustration/>;}
