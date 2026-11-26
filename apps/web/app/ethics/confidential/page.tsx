import type {Metadata} from 'next';
import ConfidentialIntakeForm from '../../../components/ConfidentialIntakeForm';
export const metadata:Metadata={title:'Signalement confidentiel',robots:{index:false,follow:false},referrer:'no-referrer'};
export default function AnonymousConfidentialIntakePage(){return <ConfidentialIntakeForm/>;}
