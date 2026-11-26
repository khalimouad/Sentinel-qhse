import Link from 'next/link';

export default function AuthenticationUnavailablePage() {
  return <main className="module-page workspace-unavailable"><section className="panel">
    <p className="section-kicker">ACCÈS AU COMPTE</p>
    <h1>La connexion n’est pas configurée</h1>
    <p>Cette instance n’est reliée à aucun fournisseur d’identité. L’administrateur doit configurer le SSO avant que les comptes utilisateurs puissent se connecter.</p>
    <div className="document-commands"><Link className="button button-primary" href="/">Retour à Sentinel</Link></div>
  </section></main>;
}
