export type MenuBlock = {kind:'heading'|'note';text:string}|{kind:'item';text:string;price:number;extra:boolean};
export interface MenuSection {title:string;blocks:MenuBlock[]}
export interface MenuSnapshot {content:MenuSection[];updated_at:string}
export const MENU_URL='https://sites.google.com/view/menu-sanobistro/men%C3%BA-esp';
