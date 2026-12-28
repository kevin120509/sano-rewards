import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
const mocks=vi.hoisted(()=>({verifyOtp:vi.fn(),resend:vi.fn(),signInWithOtp:vi.fn(),signUp:vi.fn(),signInWithPassword:vi.fn(),rpc:vi.fn()}));
vi.mock('@supabase/supabase-js',()=>({createClient:()=>({auth:mocks,rpc:mocks.rpc})}));
import { createLiveApi } from '../src/data/live';
import { localizedError, setLocale } from '../src/lib/i18n';
const api=createLiveApi('https://example.invalid','local-test-key');
describe('contratos de Auth (sin red)',()=>{
 beforeEach(()=>{vi.clearAllMocks();vi.stubGlobal('window',{location:{origin:'http://127.0.0.1:5181'}});});
 afterEach(()=>vi.unstubAllGlobals());
 it('envia signup con metadata y espera confirmacion',async()=>{mocks.signUp.mockResolvedValue({data:{session:null},error:null});expect(await api.signUpWithPassword(' test@example.invalid ','secret-test',{full_name:'Prueba'})).toEqual({needsEmailConfirm:true});expect(mocks.signUp).toHaveBeenCalledWith({email:'test@example.invalid',password:'secret-test',options:{emailRedirectTo:'http://127.0.0.1:5181/entrar',data:{full_name:'Prueba'}}});});
 it('verifica codigo de registro en el mismo flujo',async()=>{mocks.verifyOtp.mockResolvedValue({data:{session:{}},error:null});await api.verifySignupCode('test@example.invalid','12345678');expect(mocks.verifyOtp).toHaveBeenCalledWith({email:'test@example.invalid',token:'12345678',type:'email'});});
 it('el codigo vencido no se considera un acceso',async()=>{mocks.verifyOtp.mockResolvedValue({error:{message:'Token has expired',code:'otp_expired'}});await expect(api.verifySignupCode('test@example.invalid','12345678')).rejects.toMatchObject({code:'invalid_code'});});
 it('reenvia solo confirmacion, sin volver a registrar',async()=>{mocks.resend.mockResolvedValue({error:null});await api.resendSignupCode('test@example.invalid');expect(mocks.resend).toHaveBeenCalledWith({type:'signup',email:'test@example.invalid'});expect(mocks.signUp).not.toHaveBeenCalled();});
 it('acceso por codigo nunca crea usuarios nuevos',async()=>{mocks.signInWithOtp.mockResolvedValue({error:null});await api.sendEmailCode('test@example.invalid');expect(mocks.signInWithOtp).toHaveBeenCalledWith({email:'test@example.invalid',options:{shouldCreateUser:false,data:undefined}});});
 it('gives localized neutral feedback when email-only signup is forbidden',async()=>{mocks.signInWithOtp.mockResolvedValue({error:{message:'Signups not allowed for otp',code:'otp_disabled'}});await expect(api.sendEmailCode('test@example.invalid')).rejects.toMatchObject({message:'No pudimos enviar el código. Revisa tu correo o crea una cuenta si todavía no tienes una.'});});
 it('never exposes unexpected vendor errors in another language',async()=>{mocks.signInWithOtp.mockResolvedValue({error:{message:'Unexpected vendor subsystem failure',code:'unexpected_failure'}});await expect(api.sendEmailCode('test@example.invalid')).rejects.toMatchObject({message:'No pudimos completar la operación. Inténtalo de nuevo.'});});
 it('registro de tarjeta envia token nulo de forma explicita',async()=>{mocks.rpc.mockResolvedValue({error:null});await api.registerCustomer(null);expect(mocks.rpc).toHaveBeenCalledWith('register_customer',{p_token:null});});
});

it("localizes auth failures in both directions even after switching language",async()=>{
 const cases=[["Signups not allowed for otp","otp_disabled","No pudimos enviar el código.","We couldn't send a code."],["Token has expired","otp_expired","El código no es válido","The code is invalid"],["Invalid login credentials","invalid_credentials","Correo o contraseña incorrectos.","Incorrect email or password."],["try again after 23 seconds","over_email_send_rate_limit","Espera 23 segundos","Wait 23 seconds"],["Network fetch failed","network","Sin conexión.","Offline."],["Unknown upstream fault","other","No pudimos completar la operación.","We couldn't complete the action."]];
 for(const [message,code,es,en] of cases){mocks.signInWithOtp.mockResolvedValue({error:{message,code}});let canonical="";try{await api.sendEmailCode("test@example.invalid")}catch(e){canonical=(e as Error).message}setLocale("es");expect(localizedError(canonical)).toContain(es);setLocale("en");const english=localizedError(canonical);expect(english).toContain(en);setLocale("es");expect(localizedError(english)).toContain(es);}
});
