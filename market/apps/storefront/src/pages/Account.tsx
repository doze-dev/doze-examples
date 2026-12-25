import { useState } from "react";
import { api } from "../api";
import { go } from "../App";

export function Account({ onSignedIn }: { onSignedIn: () => Promise<void> }) {
  const [mode, setMode] = useState<"in" | "up">("in");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      if (mode === "up") await api.signUp(name, email, password);
      await api.signIn(email, password);
      await onSignedIn();
      go("/");
    } catch (err) {
      setError((err as Error).message);
    }
  };

  return (
    <div className="page">
      <h2>{mode === "in" ? "Sign in" : "Create an account"}</h2>
      <form className="sign" onSubmit={submit}>
      {mode === "up" && (
        <label>Name<input value={name} onChange={(e) => setName(e.target.value)} required /></label>
      )}
      <label>Email<input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required /></label>
      <label>Password<input type="password" value={password} onChange={(e) => setPassword(e.target.value)} minLength={8} required /></label>
      {error && <p className="error">{error}</p>}
      <button>{mode === "in" ? "Sign in" : "Create account"}</button>
      <button type="button" className="link" onClick={() => setMode(mode === "in" ? "up" : "in")}>
        {mode === "in" ? "New to Market? Create an account" : "Have an account? Sign in"}
      </button>
      </form>
    </div>
  );
}
