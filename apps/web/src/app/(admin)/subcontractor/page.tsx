import { redirect } from "next/navigation"

export default function page() {
    redirect("/subcontractor/dashboard")
    return (
        <div>
            <h1>Subcontractor</h1>
        </div>
    )
};
