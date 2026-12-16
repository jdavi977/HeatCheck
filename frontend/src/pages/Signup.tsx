export default function Signup() {
  return (
    <div>
      <section>
        <h1>Watch your habits heat up.</h1>
        <p>Track daily, weekly and monthly goals on a calendar heatmap.</p>
      </section>

      <section>
        <h2>Create your account</h2>
        <form>
          <label>
            Name
            <input name="name" />
          </label>
          <label>
            Email
            <input name="email" type="email" />
          </label>
          <label>
            Password
            <input name="password" type="password" />
          </label>
          <button type="submit">Create account</button>
        </form>
      </section>
    </div>
  )
}
