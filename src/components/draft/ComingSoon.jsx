export default function ComingSoon({ title, children }) {
    return (
        <div className='no-results' style={{ textAlign: "center" }}>
            <h2>{title}</h2>
            <p>{children}</p>
        </div>
    );
}
