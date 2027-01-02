import styles from "./Hero.module.css";

// aside: a card beside the words on laptops, and under them on smaller screens.
function Hero({ aside, children, ...props }) {
    return (
        <div className={styles.hero} {...props}>
            {aside ? (
                <div className={`container ${styles.split}`}>
                    <div>{children}</div>
                    {aside}
                </div>
            ) : (
                <div className='container'>{children}</div>
            )}
        </div>
    );
}

function Title({ children, className = "" }) {
    return <h1 className={`${styles.title} ${className}`}>{children}</h1>;
}

function Promo({ children, className = "" }) {
    return <div className={`${styles.promo} ${className}`}>{children}</div>;
}

Hero.Title = Title;
Hero.Promo = Promo;

export default Hero;
