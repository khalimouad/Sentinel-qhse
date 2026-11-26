import type {Metadata} from 'next';
import ConfidentialFollowupPage from '../../../../components/ConfidentialFollowupPage';
export const metadata:Metadata={title:'Suivi confidentiel',robots:{index:false,follow:false},referrer:'no-referrer'};
export default function AnonymousConfidentialFollowup(){return <ConfidentialFollowupPage/>;}
