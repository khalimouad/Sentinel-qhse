import Link from 'next/link';
import PublicFlow from '../../../components/ui/PublicFlow';

export default function AuthenticationUnavailablePage() {
  return <PublicFlow title="La connexion n’est pas configurée" context="Accès au compte">
    <p>Cette instance n’est reliée à aucun fournisseur d’identité. L’administrateur doit configurer le SSO avant que les comptes utilisateurs puissent se connecter.</p>
    <div className="document-commands"><Link className="button button-primary" href="/">Retour à Sentinel</Link></div>
  </PublicFlow>;
}
