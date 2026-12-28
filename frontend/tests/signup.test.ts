import { describe, expect, it, vi } from 'vitest';
import { completeVerifiedSignup } from '../src/domain/signup';
const api=()=>({myRole:vi.fn<any>().mockResolvedValue(null),myCard:vi.fn<any>().mockResolvedValue(null),getProfile:vi.fn<any>().mockResolvedValue({full_name:'Usuario Prueba',phone:'9991234567'}),updateProfile:vi.fn<any>().mockResolvedValue(undefined),registerCustomer:vi.fn<any>().mockResolvedValue(undefined)});
describe('registro confirmado',()=>{
 it('crea la tarjeta solo tras la confirmacion y conserva el QR', async()=>{const a=api();expect(await completeVerifiedSignup(a,'grupo')).toBe('created');expect(a.updateProfile).toHaveBeenCalledWith({full_name:'Usuario Prueba',phone:'9991234567'});expect(a.registerCustomer).toHaveBeenCalledOnce();expect(a.registerCustomer).toHaveBeenCalledWith('grupo');});
 it('no vuelve a crear ni cambia datos de una cuenta existente',async()=>{const a=api();a.myCard.mockResolvedValue({code:'C-1234'});expect(await completeVerifiedSignup(a,null)).toBe('existing');expect(a.updateProfile).not.toHaveBeenCalled();expect(a.registerCustomer).not.toHaveBeenCalled();});
 it('respeta el rol del personal',async()=>{const a=api();a.myRole.mockResolvedValue('owner');expect(await completeVerifiedSignup(a,null)).toBe('staff');expect(a.myCard).not.toHaveBeenCalled();});
 it('pide completar datos si faltan',async()=>{const a=api();a.getProfile.mockResolvedValue({full_name:'Usuario Prueba',phone:null});expect(await completeVerifiedSignup(a,null)).toBe('complete');expect(a.registerCustomer).not.toHaveBeenCalled();});
 it('no registra si falla guardar perfil',async()=>{const a=api();a.updateProfile.mockRejectedValue(Error('error'));await expect(completeVerifiedSignup(a,null)).rejects.toThrow();expect(a.registerCustomer).not.toHaveBeenCalled();});
});
